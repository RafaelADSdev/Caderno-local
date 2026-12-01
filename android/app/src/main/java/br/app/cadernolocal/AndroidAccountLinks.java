package br.app.cadernolocal;

import java.net.URI;
import java.util.regex.Pattern;

final class AndroidAccountLinks {
    private static final Pattern FLOW_QUERY = Pattern.compile("flow=[A-Za-z0-9_-]{43}");
    private static final Pattern GRANT_QUERY = Pattern.compile("grant=[A-Za-z0-9_-]{43}");

    private final URI origin;

    AndroidAccountLinks(String buildOrigin) {
        origin = parse(buildOrigin);
    }

    boolean isAvailable() {
        return origin != null && "https".equals(origin.getScheme()) && origin.getHost() != null;
    }

    String loginUrl() {
        return origin + "/login?platform=android";
    }

    boolean isAccountUrl(String value) {
        URI url = parse(value);
        return isAvailable() && url != null && "https".equals(url.getScheme())
                && origin.getHost().equalsIgnoreCase(url.getHost()) && port(origin) == port(url)
                && url.getRawUserInfo() == null;
    }

    boolean isBrowserStart(String value) {
        URI url = accountRoute(value, "/auth/android/browser");
        return url != null && url.getRawQuery() != null && FLOW_QUERY.matcher(url.getRawQuery()).matches();
    }

    boolean isLocalExit(String value) {
        URI url = accountRoute(value, "/auth/android/local");
        return url != null && url.getRawQuery() == null;
    }

    String finishUrl(String callback) {
        if (!isAvailable()) return null;
        URI url = parse(callback);
        if (url == null || !"cadernolocal".equals(url.getScheme()) || !"auth".equals(url.getRawAuthority())
                || !"/complete".equals(url.getRawPath()) || url.getRawFragment() != null
                || url.getRawQuery() == null || !GRANT_QUERY.matcher(url.getRawQuery()).matches()) return null;
        return origin + "/auth/android/finish?" + url.getRawQuery();
    }

    private URI accountRoute(String value, String path) {
        if (!isAccountUrl(value)) return null;
        URI url = parse(value);
        return path.equals(url.getRawPath()) && url.getRawFragment() == null ? url : null;
    }

    private static int port(URI url) {
        return url.getPort() == -1 ? 443 : url.getPort();
    }

    private static URI parse(String value) {
        if (value == null || value.isEmpty()) return null;
        try {
            return URI.create(value);
        } catch (IllegalArgumentException invalid) {
            return null;
        }
    }
}
