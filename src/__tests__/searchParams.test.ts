import { parseSearch, toQueryString } from '../features/profiles/searchParams';

describe('query string каталога', () => {
  it('некорректные значения из URL заменяются значениями по умолчанию', () => {
    const p = parseSearch(new URLSearchParams('status=hacked&sort=drop&minScore=7&page=-3&q=%20BoT%20'));
    expect(p).toEqual({ q: 'bot', status: 'all', minScore: 0, sort: 'score_desc', page: 1 });
  });
  it('каноническая форма: умолчания не пишутся, порядок фиксирован', () => {
    expect(toQueryString(parseSearch(new URLSearchParams('page=1&status=all')))).toBe('');
    expect(toQueryString(parseSearch(new URLSearchParams('page=2&q=x&status=pending')))).toBe('q=x&status=pending&page=2');
  });
});
