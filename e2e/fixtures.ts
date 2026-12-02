import { test as base, expect, type BrowserContext, type Page } from 'playwright/test';
export { expect };
export type { Page, Locator } from 'playwright/test';

export function observeBrowser(context: BrowserContext, page: Page, origin: string): string[] {
  const errors: string[] = [];
  context.on('request', request => {
    if (!['image', 'font', 'media'].includes(request.resourceType())) return;
    const url = new URL(request.url());
    if (['http:', 'https:'].includes(url.protocol) && url.origin !== origin) {
      errors.push('External ' + request.resourceType() + ' request: ' + url.href);
    }
  });
  const inspect = (target: Page) => {
    target.on('pageerror', error => errors.push(error.message));
    target.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    target.on('response', response => {
      if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
    });
  };
  inspect(page);
  context.on('page', inspect);
  return errors;
}

export const test = base.extend<{ browserHealth: void }>({
  browserHealth: [async ({ context, page, baseURL }, use) => {
    const errors=observeBrowser(context,page,new URL(baseURL!).origin);
    await use();
    expect(errors, 'Chrome page errors, console errors, HTTP errors and external media requests').toEqual([]);
  }, { auto: true }],
});
