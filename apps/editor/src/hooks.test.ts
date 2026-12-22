import { describe, expect, test } from 'vitest';
import { reroute } from './hooks.ts';

function routeFor(address: string) {
  return reroute({ url: new URL(address), fetch });
}

describe('reroute', () => {
  test("takes the file Anki serves for the page's own route", () => {
    expect(routeFor('http://127.0.0.1:4000/_addons/123/web/index.html')).toBe('/_addons/123/web/');
  });

  test('leaves any other address as it is', () => {
    expect(routeFor('http://127.0.0.1:3000/')).toBeUndefined();
  });
});
