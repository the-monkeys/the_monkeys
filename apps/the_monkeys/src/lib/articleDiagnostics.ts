export const articleDiagnosticsKey = 'monkeys.article-diagnostics.v1';

export function articleDiagnosticsAllowed() {
  try {
    return localStorage.getItem(articleDiagnosticsKey) === 'allow';
  } catch {
    return false;
  }
}
