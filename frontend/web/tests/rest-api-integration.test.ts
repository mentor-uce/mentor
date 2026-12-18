import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import axios, {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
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

  afterAll(() => {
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

      expect(config.apiBaseUrl).toBe('https://gateway.mentor.edu/api/v1');
      expect(config.apiGatewayUrl).toBe('https://gateway.mentor.edu/api/v1');
    });

    it('falls back to VITE_API_BASE_URL and finally to /api/v1', () => {
      const fromEnv = resolveRuntimeConfig(
        { __MENTOR_CONFIG__: {} },
        { VITE_API_BASE_URL: 'http://localhost:8080/api/v1/' },
      );
      expect(fromEnv.apiBaseUrl).toBe('http://localhost:8080/api/v1');

      const fromDefault = resolveRuntimeConfig({ __MENTOR_CONFIG__: {} }, {});
      expect(fromDefault.apiBaseUrl).toBe('/api/v1');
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

      expect(result.reachable).toBe(true);
      expect(recordedConfigs).toHaveLength(1);
      expect(recordedConfigs[0].url).toBe('/hello');
      expect(recordedConfigs[0].baseURL).toBe('http://localhost:8080/api/v1');
      expect(recordedConfigs[0].headers.get('Authorization')).toBe(
        'Bearer in-memory-access-token',
      );
      expect(recordedConfigs[0].headers.get('Accept')).toBe('application/json');
      expect(recordedConfigs[0].headers.get('Content-Type')).toBe(
        'application/json',
      );
    });

    it('omits Authorization header when in-memory token provider returns null', async () => {
      setAuthTokenProvider(() => null);
      mockTransport = async (config) => createJsonResponse(config, 200, []);

      const catalog = new CatalogApiAdapter();
      await catalog.listCategories();

      expect(recordedConfigs[0].headers.get('Authorization')).toBeUndefined();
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
        expect(
          /\b(localStorage|sessionStorage|document\.cookie)\b/.test(
            sourceWithoutComments,
          ),
        ).toBe(false);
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

      await expect(promise).rejects.toMatchObject({
        name: 'ApiGatewayError',
        isAborted: true,
        isNetworkError: false,
        code: 'ERR_CANCELED',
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

      expect(status.reachable).toBe(true);
      expect(status.message).toBe('Mentor backend is running');
      expect(Date.parse(status.checkedAt)).toBeGreaterThan(0);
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

      expect(categories).toEqual([
        {
          id: 'cat-1',
          name: 'Ciencias Exactas',
          slug: 'ciencias-exactas',
          description: undefined,
          active: true,
        },
      ]);
      expect(subjects).toEqual([]);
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

        try {
          await catalog.listSubjects();
          expect.unreachable('Expected ApiGatewayError to be thrown');
        } catch (err) {
          expect(err).toBeInstanceOf(ApiGatewayError);
          const apiErr = err as ApiGatewayError;
          expect(apiErr.statusCode).toBe(testCase.status);
          expect(apiErr.message).toBe(testCase.body.message);
          expect(apiErr.isNetworkError).toBe(false);
          expect(apiErr.isAborted).toBe(false);
          if (testCase.expectedDetailKey) {
            expect(
              apiErr.validationDetails?.[testCase.expectedDetailKey],
            ).toBeTruthy();
          }
        }
      }

      mockTransport = async (config) => {
        throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
      };

      await expect(catalog.listCategories()).rejects.toMatchObject({
        name: 'ApiGatewayError',
        statusCode: 0,
        isNetworkError: true,
        isAborted: false,
      });
    });
  });
});
