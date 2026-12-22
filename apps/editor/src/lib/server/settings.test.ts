import { homedir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { readSettings } from './settings.ts';

const REAL_KEY = 'sk-ant-real-key';
const SANDBOX_URL = 'http://127.0.0.1:53211';

describe('readSettings', () => {
  describe('with nothing set', () => {
    const defaults = {
      ankiUrl: 'http://127.0.0.1:8765',
      claude: { apiKey: undefined, baseURL: undefined },
      dictionaryDirectory: '../../data',
      forvoDirectory: join(homedir(), 'Downloads'),
    };

    test('reads the real Anki and its usual folders, without Claude', () => {
      expect(readSettings({})).toEqual(defaults);
    });

    test('takes a variable left blank in .env as unset', () => {
      const blank = {
        ANTHROPIC_API_KEY: '',
        DICTIONARY_DIR: '',
        FORVO_DOWNLOADS: '',
        SANDBOX_URL: '',
        SANDBOX_CLAUDE: '',
      };
      expect(readSettings(blank)).toEqual(defaults);
    });
  });

  test('takes the key and the folders from the environment', () => {
    expect(
      readSettings({
        ANTHROPIC_API_KEY: REAL_KEY,
        DICTIONARY_DIR: '/dictionary',
        FORVO_DOWNLOADS: '/forvo',
      }),
    ).toEqual({
      ankiUrl: 'http://127.0.0.1:8765',
      claude: { apiKey: REAL_KEY, baseURL: undefined },
      dictionaryDirectory: '/dictionary',
      forvoDirectory: '/forvo',
    });
  });

  describe('in the sandbox, with a key set', () => {
    test('asks the sandbox for Anki and Claude, and never holds the key', () => {
      const settings = readSettings({ ANTHROPIC_API_KEY: REAL_KEY, SANDBOX_URL });
      expect(settings.ankiUrl).toBe(SANDBOX_URL);
      expect(settings.claude).toEqual({ apiKey: 'sandbox-placeholder-key', baseURL: SANDBOX_URL });
    });

    test('has no key at all with Claude off', () => {
      const env = { ANTHROPIC_API_KEY: REAL_KEY, SANDBOX_URL, SANDBOX_CLAUDE: 'off' };
      expect(readSettings(env).claude).toEqual({ apiKey: undefined, baseURL: SANDBOX_URL });
    });

    test('throws on a SANDBOX_CLAUDE that is neither on nor off', () => {
      expect(() => readSettings({ SANDBOX_URL, SANDBOX_CLAUDE: 'no' })).toThrow(
        'SANDBOX_CLAUDE must be on or off, not no',
      );
    });
  });
});
