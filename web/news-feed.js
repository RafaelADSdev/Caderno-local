const relativeTime = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'always', style: 'short' });
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
const textDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

function validDate(value) {
  return typeof value === 'number' && value > 0 && !Number.isNaN(new Date(value).getTime());
}

function publicationLabel(publishedAt, now) {
  const minutes = Math.floor((now - publishedAt) / 60_000);
  if (minutes < -2 || minutes >= 7 * 24 * 60) return textDate.format(publishedAt);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return relativeTime.format(-minutes, 'minute');
  if (minutes < 24 * 60) return relativeTime.format(-Math.floor(minutes / 60), 'hour');
  return relativeTime.format(-Math.floor(minutes / (24 * 60)), 'day');
}

function isArticle(value) {
  if (!value || typeof value.title !== 'string' || !value.title.trim()
      || typeof value.source !== 'string' || !value.source.trim()
      || typeof value.url !== 'string' || value.url.length > 2048) return false;
  try {
    const url = new URL(value.url);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function renderArticle({ title, source, publishedAt, url }, html, now) {
  const timestamp = validDate(publishedAt)
    ? `<span aria-hidden="true"> · </span><time datetime="${new Date(publishedAt).toISOString()}"
          title="${html(dateTime.format(publishedAt))}">${html(publicationLabel(publishedAt, now))}</time>`
    : '';
  return `<li><button type="button" class="news-feed-article" data-action="read-feed-news" data-value="${html(url)}">
    <span class="news-feed-article-text">
      <strong>${html(title)}</strong>
      <span class="news-feed-meta">${html(source)}${timestamp}</span>
    </span>
    <span class="news-feed-arrow" aria-hidden="true">↗</span>
  </button></li>`;
}

export function renderNewsFeedSurface(kind, snapshot, html, now = Date.now()) {
  if (!snapshot) return '';
  const compact = kind === 'home';
  const validArticles = Array.isArray(snapshot.articles) ? snapshot.articles.filter(isArticle) : [];
  const seen = new Set();
  const latestForSort = (item) => validDate(item.publishedAt) ? item.publishedAt : 0;
  validArticles.sort((left, right) => latestForSort(right) - latestForSort(left));
  const articles = [];
  const limit = compact ? 4 : 40;
  for (const article of validArticles) {
    if (seen.has(article.url)) continue;
    seen.add(article.url);
    articles.push(article);
    if (articles.length === limit) break;
  }
  const refreshing = snapshot.refreshing === true;
  const failed = snapshot.error === true;
  const updated = validDate(snapshot.updatedAt) ? dateTime.format(snapshot.updatedAt) : '';
  const status = refreshing ? 'Buscando manchetes…'
    : failed ? (articles.length ? 'Mostrando a última atualização disponível.' : 'Não foi possível carregar as notícias.')
    : !articles.length ? 'Nenhuma notícia disponível.' : '';

  return `${!compact || status ? `<div class="news-feed-toolbar">
      <div class="news-feed-status" role="status">${status
        ? `<span>${status}</span>`
        : ''}${updated && !compact ? `<time datetime="${new Date(snapshot.updatedAt).toISOString()}">Atualizado em ${html(updated)}</time>` : ''}</div>
      ${!compact || (failed || refreshing) && !articles.length ? `<button type="button" class="button button-secondary news-feed-refresh" data-action="refresh-feed-news"${refreshing ? ' aria-disabled="true"' : ''}>Atualizar</button>` : ''}
    </div>` : ''}
    ${articles.length ? `<ul class="news-feed-list" aria-label="Manchetes recentes">
      ${articles.map((article) => renderArticle(article, html, now)).join('')}
    </ul>` : ''}`;
}
