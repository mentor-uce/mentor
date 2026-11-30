import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, beforeEach, describe, it } from 'node:test';
import axios, {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { CatalogApiAdapter } from '@/adapters/catalogApiAdapter';
import { GatewayApiAdapter } from '@/adapters/gatewayApiAdapter';
import { resolveRuntimeConfig } from '@/config';
import {
  ApiGatewayError,
  httpClient,
  setAuthTokenProvider,
} from '@/services/api';

const testsDir = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.resolve(testsDir, '../src');

const recordedConfigs: InternalAxiosRequestConfig[] = [];
const originalAdapter = httpClient.defaults.adapter;

let mockTransport: (
  config: InternalAxiosRequestConfig,
) => Promise<AxiosResponse> = async (config) => ({
  data: { message: 'Not found' },
  status: 404,
  statusText: 'Not Found',
  headers: {},
  config,
});

function createJsonResponse<T>(
  config: InternalAxiosRequestConfig,
  status: number,
  data: T,
): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status >= 200 && status < 300 ? 'OK' : 'Error',
    headers: { 'content-type': 'application/json' },
    config,
  };
}

function createHttpError(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown,
): AxiosError {
  return new AxiosError(
    `Request failed with status code ${status}`,
    status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    createJsonResponse(config, status, data),
  );
}

describe('REST API Gateway Integration (MEN-29)', () => {
  const testAdapter: AxiosAdapter = async (config) => {
    recordedConfigs.push(config);
    return mockTransport(config);
  };

  after(() => {
    setAuthTokenProvider(null);
    httpClient.defaults.adapter = originalAdapter;
  });

  beforeEach(() => {
    recordedConfigs.length = 0;
    httpClient.defaults.baseURL = 'http://localhost:8080/api/v1';
    httpClient.defaults.adapter = testAdapter;
    setAuthTokenProvider(null);
  });

  describe('Runtime configuration (window.__MENTOR_CONFIG__)', () => {
    it('resolves apiBaseUrl from window.__MENTOR_CONFIG__ and strips trailing slash', () => {
      const config = resolveRuntimeConfig(
        { __MENTOR_CONFIG__: { apiBaseUrl: 'https://gateway.mentor.edu/api/v1/' } },
        { VITE_API_BASE_URL: 'http://localhost:8080/api/v1' },
      );

      assert.equal(config.apiBaseUrl, 'https://gateway.mentor.edu/api/v1');
      assert.equal(config.apiGatewayUrl, 'https://gateway.mentor.edu/api/v1');
    });

    it('falls back to VITE_API_BASE_URL and finally to /api/v1', () => {
      const fromEnv = resolveRuntimeConfig(
        { __MENTOR_CONFIG__: {} },
        { VITE_API_BASE_URL: 'http://localhost:8080/api/v1/' },
      );
      assert.equal(fromEnv.apiBaseUrl, 'http://localhost:8080/api/v1');

      const fromDefault = resolveRuntimeConfig({ __MENTOR_CONFIG__: {} }, {});
      assert.equal(fromDefault.apiBaseUrl, '/api/v1');
    });
  });

  describe('In-memory Authorization header and zero persistent storage', () => {
    it('attaches Authorization Bearer token from memory and keeps JSON headers', async () => {
      setAuthTokenProvider(() => 'in-memory-access-token');
      mockTransport = async (config) =>
        createJsonResponse(config, 200, {
          message: 'Mentor backend is running',
        });

      const adapter = new GatewayApiAdapter();
      const result = await adapter.checkHello();

      assert.equal(result.reachable, true);
      assert.equal(recordedConfigs.length, 1);
      assert.equal(recordedConfigs[0].url, '/hello');
      assert.equal(recordedConfigs[0].baseURL, 'http://localhost:8080/api/v1');
      assert.equal(
        recordedConfigs[0].headers.get('Authorization'),
        'Bearer in-memory-access-token',
      );
      assert.equal(recordedConfigs[0].headers.get('Accept'), 'application/json');
      assert.equal(
        recordedConfigs[0].headers.get('Content-Type'),
        'application/json',
      );
    });

    it('omits Authorization header when in-memory token provider returns null', async () => {
      setAuthTokenProvider(() => null);
      mockTransport = async (config) => createJsonResponse(config, 200, []);

      const catalog = new CatalogApiAdapter();
      await catalog.listCategories();

      assert.equal(recordedConfigs[0].headers.get('Authorization'), undefined);
    });

    it('contains zero executable references to localStorage, sessionStorage, or document.cookie in API modules', () => {
      const filesToCheck = [
        path.join(srcRoot, 'services/api/apiClient.ts'),
        path.join(srcRoot, 'services/api/apiError.ts'),
        path.join(srcRoot, 'adapters/gatewayApiAdapter.ts'),
        path.join(srcRoot, 'adapters/catalogApiAdapter.ts'),
        path.join(srcRoot, 'config/runtime.ts'),
      ];

      for (const filePath of filesToCheck) {
        const sourceWithoutComments = readFileSync(filePath, 'utf8')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/\/\/.*$/gm, '');
        assert.equal(
          /\b(localStorage|sessionStorage|document\.cookie)\b/.test(
            sourceWithoutComments,
          ),
          false,
          `Unexpected persistent storage usage in ${filePath}`,
        );
      }
    });
  });

  describe('Request cancellation with AbortController', () => {
    it('aborts an in-flight request and normalizes ApiGatewayError.isAborted', async () => {
      mockTransport = (config) =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            resolve(
              createJsonResponse(config, 200, { message: 'Late response' }),
            );
          }, 500);

          config.signal?.addEventListener?.('abort', () => {
            clearTimeout(timer);
            reject(new axios.CanceledError('aborted', config));
          });
        });

      const controller = new AbortController();
      const adapter = new GatewayApiAdapter();
      const promise = adapter.checkHello(controller.signal);

      setTimeout(() => controller.abort(), 15);

      await assert.rejects(promise, (err: unknown) => {
        assert.ok(err instanceof ApiGatewayError);
        assert.equal(err.isAborted, true);
        assert.equal(err.isNetworkError, false);
        assert.equal(err.code, 'ERR_CANCELED');
        return true;
      });
    });
  });

  describe('Public hello & Catalog DTOs, empty lists, and error normalization', () => {
    it('consumes GET /api/v1/hello DTO cleanly', async () => {
      mockTransport = async (config) =>
        createJsonResponse(config, 200, {
          message: 'Mentor backend is running',
        });

      const adapter = new GatewayApiAdapter();
      const status = await adapter.checkHello();

      assert.equal(status.reachable, true);
      assert.equal(status.message, 'Mentor backend is running');
      assert.ok(Date.parse(status.checkedAt) > 0);
    });

    it('consumes GET /catalog/categories and GET /catalog/subjects including empty arrays', async () => {
      mockTransport = async (config) => {
        if (config.url === '/catalog/categories') {
          return createJsonResponse(config, 200, [
            { id: 'cat-1', name: 'Ciencias Exactas', slug: 'ciencias-exactas' },
          ]);
        }
        if (config.url === '/catalog/subjects') {
          return createJsonResponse(config, 200, []);
        }
        throw createHttpError(config, 404, { message: 'Not found' });
      };

      const catalog = new CatalogApiAdapter();
      const categories = await catalog.listCategories();
      const subjects = await catalog.listSubjects();

      assert.equal(categories.length, 1);
      assert.deepEqual(categories[0], {
        id: 'cat-1',
        name: 'Ciencias Exactas',
        slug: 'ciencias-exactas',
        description: undefined,
        active: true,
      });
      assert.deepEqual(subjects, []);
    });

    it('normalizes HTTP 400, 401, 422, 500, 503, and network errors into ApiGatewayError', async () => {
      const catalog = new CatalogApiAdapter();

      const cases = [
        {
          status: 400,
          body: {
            message: 'Bad filter',
            fieldErrors: { category: 'Invalid category' },
          },
          expectedDetailKey: 'category',
        },
        {
          status: 401,
          body: { message: 'Unauthorized token' },
        },
        {
          status: 422,
          body: {
            message: 'Validation failed',
            errors: { subject: 'Required' },
          },
          expectedDetailKey: 'subject',
        },
        {
          status: 500,
          body: { message: 'Internal failure' },
        },
        {
          status: 503,
          body: { message: 'Gateway unavailable' },
        },
      ];

      for (const testCase of cases) {
        mockTransport = async (config) => {
          throw createHttpError(config, testCase.status, testCase.body);
        };

        await assert.rejects(catalog.listSubjects(), (err: unknown) => {
          assert.ok(err instanceof ApiGatewayError);
          assert.equal(err.statusCode, testCase.status);
          assert.equal(err.message, testCase.body.message);
          assert.equal(err.isNetworkError, false);
          assert.equal(err.isAborted, false);
          if (testCase.expectedDetailKey) {
            assert.ok(err.validationDetails?.[testCase.expectedDetailKey]);
          }
          return true;
        });
      }

      mockTransport = async (config) => {
        throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
      };

      await assert.rejects(catalog.listCategories(), (err: unknown) => {
        assert.ok(err instanceof ApiGatewayError);
        assert.equal(err.statusCode, 0);
        assert.equal(err.isNetworkError, true);
        assert.equal(err.isAborted, false);
        return true;
      });
    });
  });
});
