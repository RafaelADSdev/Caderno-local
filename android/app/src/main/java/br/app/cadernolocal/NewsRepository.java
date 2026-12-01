package br.app.cadernolocal;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Network;
import android.os.SystemClock;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.xmlpull.v1.XmlPullParserException;

final class NewsRepository {
    private static final String TAG = "CadernoNews";
    private static final String CACHE_KEY = "rss-v1";
    private static final long AUTO_MAX_AGE_MS = 15 * 60_000L;
    private static final long AUTO_COOLDOWN_MS = 2 * 60_000L;
    private static final long MANUAL_COOLDOWN_MS = 30_000L;
    private static final int MAX_ARTICLES = 36;
    private static final int MAX_CACHE_JSON = 256 * 1024;
    private static NewsRepository instance;

    record CachedFeed(List<NewsRss.Article> articles, String etag, String modified) {}
    private record State(Map<NewsRss.Source, CachedFeed> feeds, long updatedAt,
                         boolean refreshing, boolean error) {}
    private record PublishedArticle(NewsRss.Source source, NewsRss.Article article) {}

    static final class Refresh {
        private volatile boolean cancelled;

        void cancel() {
            cancelled = true;
        }
    }

    private final SharedPreferences prefs;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final List<Runnable> listeners = new CopyOnWriteArrayList<>();
    private volatile State state;
    private long lastAttempt = -1;

    static synchronized NewsRepository get(Context context) {
        if (instance == null) instance = new NewsRepository(context.getApplicationContext());
        return instance;
    }

    private NewsRepository(Context context) {
        prefs = context.getSharedPreferences("headlines", Context.MODE_PRIVATE);
        state = readCache();
    }

    void addListener(Runnable listener) {
        listeners.add(listener);
    }

    void removeListener(Runnable listener) {
        listeners.remove(listener);
    }

    synchronized Refresh refresh(boolean force, Network network, Runnable finished) {
        State before = state;
        long elapsed = SystemClock.elapsedRealtime();
        long cooldown = force ? MANUAL_COOLDOWN_MS : AUTO_COOLDOWN_MS;
        long cacheAge = System.currentTimeMillis() - before.updatedAt();
        if (before.refreshing() || (lastAttempt != -1 && elapsed - lastAttempt < cooldown)
                || (!force && !before.error() && before.updatedAt() > 0
                && cacheAge >= 0 && cacheAge < AUTO_MAX_AGE_MS)) {
            return null;
        }
        lastAttempt = elapsed;
        Refresh refresh = new Refresh();
        state = new State(before.feeds(), before.updatedAt(), true, before.error());
        executor.execute(() -> update(before, refresh, network, finished));
        notifyListeners();
        return refresh;
    }

    boolean isCachedArticle(String url) {
        if (url == null || url.length() > 2048) return false;
        for (CachedFeed feed : state.feeds().values()) {
            for (NewsRss.Article article : feed.articles()) {
                if (article.url().equals(url)) return true;
            }
        }
        return false;
    }

    String getSnapshot() {
        State current = state;
        JSONArray entries = new JSONArray();
        List<PublishedArticle> merged = new ArrayList<>();
        current.feeds().forEach((source, feed) ->
                feed.articles().forEach(article -> merged.add(new PublishedArticle(source, article))));
        merged.sort(Comparator.comparingLong(
                (PublishedArticle value) -> value.article().publishedAt()).reversed()
                .thenComparing(value -> value.article().url()));
        try {
            int limit = Math.min(merged.size(), MAX_ARTICLES);
            for (int index = 0; index < limit; index++) {
                PublishedArticle entry = merged.get(index);
                entries.put(serializeArticle(entry.article()).put("source", entry.source().label));
            }
            return new JSONObject().put("articles", entries).put("updatedAt", current.updatedAt())
                    .put("refreshing", current.refreshing()).put("error", current.error()).toString();
        } catch (JSONException impossible) {
            return "{\"articles\":[],\"updatedAt\":0,\"refreshing\":false,\"error\":true}";
        }
    }

    private void update(State before, Refresh request, Network network, Runnable finished) {
        State next = new State(before.feeds(), before.updatedAt(), false, before.error());
        try {
            Map<NewsRss.Source, CachedFeed> feeds = new EnumMap<>(NewsRss.Source.class);
            feeds.putAll(before.feeds());
            boolean success = false;
            for (NewsRss.Source source : NewsRss.Source.values()) {
                if (request.cancelled) return;
                try {
                    feeds.put(source, fetch(source, feeds.get(source), request, network));
                    success = true;
                } catch (IOException | XmlPullParserException | RuntimeException unavailable) {
                    Log.d(TAG, "Feed unavailable " + source.name());
                }
            }
            if (request.cancelled) return;
            if (success) {
                long updatedAt = System.currentTimeMillis();
                next = new State(Collections.unmodifiableMap(feeds), updatedAt, false, false);
                writeCache(next);
            } else {
                next = new State(before.feeds(), before.updatedAt(), false, true);
            }
        } finally {
            state = next;
            notifyListeners();
            if (finished != null) finished.run();
        }
    }

    private void notifyListeners() {
        for (Runnable listener : listeners) listener.run();
    }

    private static CachedFeed fetch(NewsRss.Source source, CachedFeed cached, Refresh request,
                                    Network network) throws IOException, XmlPullParserException {
        URL url = new URL(source.feedAddress);
        HttpsURLConnection connection = (HttpsURLConnection) (network == null
                ? url.openConnection() : network.openConnection(url));
        try {
            connection.setConnectTimeout(5000);
            connection.setReadTimeout(6000);
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setRequestProperty("Accept", "application/rss+xml,application/xml,text/xml");
            connection.setRequestProperty("User-Agent", "CadernoLocal/1.4 (RSS reader)");
            if (cached != null) {
                if (!cached.etag().isEmpty()) connection.setRequestProperty("If-None-Match", cached.etag());
                if (!cached.modified().isEmpty()) {
                    connection.setRequestProperty("If-Modified-Since", cached.modified());
                }
            }
            int response = connection.getResponseCode();
            if (response == HttpsURLConnection.HTTP_NOT_MODIFIED && cached != null) return cached;
            if (response != HttpsURLConnection.HTTP_OK || !isXml(connection.getContentType())
                    || connection.getContentLengthLong() > NewsRss.MAX_FEED_BYTES || request.cancelled) {
                throw new IOException("RSS response rejected");
            }
            byte[] payload;
            try (InputStream input = connection.getInputStream()) {
                payload = readBounded(input, request);
            }
            return new CachedFeed(NewsRss.parse(payload, source),
                    cleanHeader(connection.getHeaderField("ETag")),
                    cleanHeader(connection.getHeaderField("Last-Modified")));
        } finally {
            connection.disconnect();
        }
    }

    private static boolean isXml(String type) {
        if (type == null) return false;
        String mediaType = type.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        return mediaType.equals("application/rss+xml") || mediaType.equals("application/xml")
                || mediaType.equals("text/xml");
    }

    private static byte[] readBounded(InputStream input, Refresh request) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int count;
        while (!request.cancelled && (count = input.read(buffer)) != -1) {
            if (out.size() + count > NewsRss.MAX_FEED_BYTES) {
                throw new IOException("RSS exceeds the size limit");
            }
            out.write(buffer, 0, count);
        }
        if (request.cancelled) throw new IOException("RSS refresh stopped");
        return out.toByteArray();
    }

    private static String cleanHeader(String value) {
        return value != null && value.length() <= 256 && value.indexOf('\r') == -1
                && value.indexOf('\n') == -1 ? value : "";
    }

    private State readCache() {
        Map<NewsRss.Source, CachedFeed> feeds = new EnumMap<>(NewsRss.Source.class);
        long updatedAt = 0;
        try {
            String stored = prefs.getString(CACHE_KEY, "");
            if (stored == null || stored.isEmpty() || stored.length() > MAX_CACHE_JSON) {
                return new State(feeds, 0, false, false);
            }
            JSONObject snapshot = new JSONObject(stored);
            for (NewsRss.Source source : NewsRss.Source.values()) {
                JSONObject savedFeed = snapshot.optJSONObject(source.name());
                if (savedFeed == null) continue;
                JSONArray savedArticles = savedFeed.optJSONArray("articles");
                if (savedArticles == null) continue;
                List<NewsRss.Article> articles = new ArrayList<>();
                for (int i = 0; i < Math.min(savedArticles.length(), NewsRss.MAX_ARTICLES_PER_SOURCE); i++) {
                    JSONObject value = savedArticles.optJSONObject(i);
                    if (value == null) continue;
                    NewsRss.Article article = NewsRss.Article.validated(source, value.optString("title"),
                            value.optString("url"), value.optLong("publishedAt"), value.optString("category"));
                    if (article != null) articles.add(article);
                }
                if (!articles.isEmpty()) {
                    feeds.put(source, new CachedFeed(articles, cleanHeader(savedFeed.optString("etag")),
                            cleanHeader(savedFeed.optString("modified"))));
                }
            }
            if (!feeds.isEmpty()) updatedAt = Math.max(0, snapshot.optLong("updatedAt"));
        } catch (JSONException | ClassCastException invalidCache) {
            Log.d(TAG, "Stored news could not be read");
        }
        return new State(Collections.unmodifiableMap(feeds), updatedAt, false, false);
    }

    private void writeCache(State current) {
        try {
            JSONObject snapshot = new JSONObject().put("updatedAt", current.updatedAt());
            for (Map.Entry<NewsRss.Source, CachedFeed> entry : current.feeds().entrySet()) {
                CachedFeed feed = entry.getValue();
                JSONArray articles = new JSONArray();
                for (NewsRss.Article article : feed.articles()) articles.put(serializeArticle(article));
                snapshot.put(entry.getKey().name(), new JSONObject().put("articles", articles)
                        .put("etag", feed.etag()).put("modified", feed.modified()));
            }
            String encoded = snapshot.toString();
            if (encoded.length() <= MAX_CACHE_JSON
                    && !prefs.edit().putString(CACHE_KEY, encoded).commit()) {
                Log.d(TAG, "Fresh news could not be saved");
            }
        } catch (JSONException invalid) {
            Log.d(TAG, "Fresh news could not be cached");
        }
    }

    private static JSONObject serializeArticle(NewsRss.Article article) throws JSONException {
        return new JSONObject().put("title", article.title()).put("url", article.url())
                .put("publishedAt", article.publishedAt()).put("category", article.category());
    }
}
