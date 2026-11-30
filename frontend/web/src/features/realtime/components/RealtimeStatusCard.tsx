import React from 'react';
import {
  AlertBanner,
  Badge,
  Button,
  CardContainer,
  Spinner,
} from '@/shared/ui';
import { useRealtime } from '../context/RealtimeProvider';

/**
 * RealtimeStatusCard
 *
 * Minimalist diagnostic card displaying live Socket.IO `/mentor` connection
 * status and an on-demand `ping` -> `pong` check via `useRealtime()` without
 * coupling UI components to `socket.io-client`.
 */
export const RealtimeStatusCard: React.FC = () => {
  const {
    connectionState,
    connect,
    pingStatus,
    pingResult,
    pingError,
    runPingCheck,
  } = useRealtime();

  const renderStatusBadge = () => {
    switch (connectionState.status) {
      case 'connected':
        return (
          <Badge variant="confirmed" showDot>
            Conectado (/mentor)
          </Badge>
        );
      case 'connecting':
        return <Badge variant="info">Conectando...</Badge>;
      case 'reconnecting':
        return (
          <Badge variant="pending">
            Reconectando ({connectionState.reconnectAttempt})
          </Badge>
        );
      case 'error':
        return <Badge variant="error">Error de socket</Badge>;
      case 'disconnected':
      default:
        return <Badge variant="neutral">Desconectado</Badge>;
    }
  };

  return (
    <CardContainer variant="elevated" className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-heading text-lg font-bold text-noche">
            Tiempo real (Socket.IO)
          </h2>
          <p className="font-sans text-xs text-slate-500">
            Namespace autenticado <code>/mentor</code> y diagnóstico{' '}
            <code>ping</code> / <code>pong</code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {renderStatusBadge()}

          {connectionState.status !== 'connected' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={connectionState.status === 'connecting'}
              onClick={() => void connect()}
            >
              Conectar
            </Button>
          )}

          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={
              connectionState.status !== 'connected' || pingStatus === 'pending'
            }
            onClick={() => void runPingCheck({ payload: 'hello' })}
          >
            {pingStatus === 'pending' ? 'Probando...' : 'Probar ping-pong'}
          </Button>
        </div>
      </div>

      {connectionState.status === 'connecting' && (
        <div className="flex items-center gap-3 py-1">
          <Spinner size="sm" label="Conectando con Socket.IO..." />
          <span className="font-sans text-sm text-slate-600">
            Estableciendo conexión WebSocket autenticada...
          </span>
        </div>
      )}

      {connectionState.lastError && (
        <AlertBanner
          variant="warning"
          title="Estado de conexión en tiempo real"
          message={connectionState.lastError}
        />
      )}

      {pingStatus === 'success' && pingResult && (
        <AlertBanner
          variant="success"
          title="Prueba ping-pong exitosa"
          message={`Respuesta "${pingResult.response}" recibida en ${pingResult.latencyMs} ms.`}
        />
      )}

      {pingStatus === 'error' && pingError && (
        <AlertBanner
          variant="error"
          title="Error en prueba ping-pong"
          message={pingError}
        />
      )}
    </CardContainer>
  );
};
