package br.app.cadernolocal;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URI;
import java.net.URISyntaxException;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.xmlpull.v1.XmlPullParser;
import org.xmlpull.v1.XmlPullParserException;
import org.xmlpull.v1.XmlPullParserFactory;

final class NewsRss {
    static final int MAX_FEED_BYTES = 512 * 1024;
    static final int MAX_ARTICLES_PER_SOURCE = 24;
    private static final int MAX_TITLE = 240;
    private static final int MAX_LINK = 2048;
    private static final int MAX_CATEGORY = 80;

    enum Source {
        AGENCIA_BRASIL("Agência Brasil", "agenciabrasil.ebc.com.br",
                "/rss/ultimasnoticias/feed.xml", "/"),
        INFOMONEY("InfoMoney", "www.infomoney.com.br", "/feed/", "/"),
        SENADO("Agência Senado", "www12.senado.leg.br",
                "/noticias/feed/todasnoticias/RSS", "/noticias/materias/");

        final String label;
        final String host;
        final String feedAddress;
        final String articlePrefix;

        Source(String label, String host, String feedPath, String articlePrefix) {
            this.label = label;
            this.host = host;
            this.feedAddress = "https://" + host + feedPath;
            this.articlePrefix = articlePrefix;
        }
    }

    record Article(String title, String url, long publishedAt, String category) {
        static Article validated(Source source, String title, String link, long when,
                                 String category) {
            String normalizedTitle = normalizedText(title, MAX_TITLE);
            String canonical = canonicalLink(source, link);
            if (normalizedTitle.isEmpty() || canonical == null) return null;
            return new Article(normalizedTitle, canonical, Math.max(0, when),
                    normalizedText(category, MAX_CATEGORY));
        }
    }

    private NewsRss() {}

    static List<Article> parse(byte[] data, Source source)
            throws IOException, XmlPullParserException {
        if (data.length == 0 || data.length > MAX_FEED_BYTES) {
            throw new IOException("RSS size outside limits");
        }
        XmlPullParserFactory factory = XmlPullParserFactory.newInstance();
        factory.setNamespaceAware(true);
        XmlPullParser reader = factory.newPullParser();
        // Token mode exposes a DTD without evaluating it or looking up external resources.
        if (reader.getFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL)) {
            reader.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL, false);
        }
        reader.setInput(new ByteArrayInputStream(data), null);

        List<Article> articles = new ArrayList<>();
        Set<String> links = new HashSet<>();
        boolean item = false;
        String field = null;
        StringBuilder contents = new StringBuilder();
        String title = "";
        String link = "";
        String category = "";
        String date = "";
        for (int token = reader.nextToken(); token != XmlPullParser.END_DOCUMENT;
             token = reader.nextToken()) {
            int depth = reader.getDepth();
            if (token == XmlPullParser.DOCDECL || depth > 32) {
                throw new IOException("Unsupported RSS markup");
            }
            if (token == XmlPullParser.START_TAG) {
                String name = reader.getName();
                String namespace = reader.getNamespace();
                if (depth == 1 && (!name.equals("rss") || !namespace.isEmpty())) {
                    throw new IOException("Expected RSS");
                }
                if (depth == 2 && (!name.equals("channel") || !namespace.isEmpty())) {
                    throw new IOException("Expected RSS channel");
                }
                if (depth == 3 && name.equals("item") && namespace.isEmpty()) {
                    item = true;
                    title = "";
                    link = "";
                    category = "";
                    date = "";
                } else if (item && depth == 4 && namespace.isEmpty()) {
                    field = switch (name) {
                        case "title", "link", "pubDate", "category" -> name;
                        default -> null;
                    };
                    contents.setLength(0);
                }
            } else if (field != null && depth == 4
                    && (token == XmlPullParser.TEXT || token == XmlPullParser.CDSECT
                    || token == XmlPullParser.ENTITY_REF)) {
                String text = reader.getText();
                if (text == null) throw new IOException("Unsupported RSS entity");
                int remaining = MAX_LINK + 1 - contents.length();
                if (remaining > 0) contents.append(text, 0, Math.min(text.length(), remaining));
            } else if (token == XmlPullParser.END_TAG && item) {
                if (depth == 4 && field != null) {
                    String text = contents.toString();
                    switch (field) {
                        case "title" -> title = text;
                        case "link" -> link = text;
                        case "pubDate" -> date = text;
                        case "category" -> {
                            if (category.isEmpty()) category = text;
                        }
                        default -> { }
                    }
                    field = null;
                } else if (depth == 3) {
                    Article article = Article.validated(source, title, link, timestamp(date), category);
                    if (article != null && links.add(article.url())
                            && articles.size() < MAX_ARTICLES_PER_SOURCE) {
                        articles.add(article);
                    }
                    item = false;
                }
            }
        }
        if (articles.isEmpty()) throw new IOException("RSS has no usable articles");
        return articles;
    }

    private static long timestamp(String value) {
        value = value.trim();
        try {
            // RSS 2 uses RFC 1123. Agência Senado supplies ISO timestamps.
            return ZonedDateTime.parse(value, DateTimeFormatter.RFC_1123_DATE_TIME)
                    .toInstant().toEpochMilli();
        } catch (DateTimeParseException ignored) {
            try {
                return Instant.parse(value).toEpochMilli();
            } catch (DateTimeParseException invalid) {
                return 0;
            }
        }
    }

    private static String canonicalLink(Source source, String value) {
        String link = value.trim();
        if (link.isEmpty() || link.length() > MAX_LINK) return null;
        try {
            URI uri = new URI(link);
            String path = uri.getRawPath();
            if (!"https".equals(uri.getScheme()) || !source.host.equals(uri.getHost())
                    || uri.getRawUserInfo() != null || uri.getPort() != -1
                    || path == null || !path.startsWith(source.articlePrefix)
                    || path.length() <= source.articlePrefix.length() || path.startsWith("//")) {
                return null;
            }
            // Article links supplied by these publishers are canonical path URLs.
            return "https://" + source.host + path;
        } catch (URISyntaxException invalid) {
            return null;
        }
    }

    private static String normalizedText(String value, int limit) {
        String text = value.replaceAll("[\\p{Cntrl}\\p{Z}\\s]+", " ").trim();
        if (text.length() <= limit) return text;
        int end = limit - 1;
        if (Character.isHighSurrogate(text.charAt(end - 1))) end--;
        return text.substring(0, end).trim() + "…";
    }
}
