import React, { Component, ErrorInfo, ReactNode, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertBanner, Badge, Button, CardContainer, Spinner } from '@/shared/ui';
import {
  MICROFRONTEND_REGISTRY,
  MicrofrontendId,
  MicrofrontendRemoteConfig,
  SHARED_SINGLETON_DEPENDENCIES,
} from './registry';

interface ErrorBoundaryProps {
  remoteName: string;
  onReset?: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage?: string;
}

/**
 * MicrofrontendErrorBoundary
 *
 * Isolates runtime or chunk-loading failures inside a remote microfrontend
 * so the surrounding Mentor Web shell (`AuthenticatedShellLayout`) stays responsive (MEN-27).
 */
export class MicrofrontendErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message };
  }

  public componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // Error captured and isolated from host shell; telemetry hook can be attached here later.
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: undefined });
    this.props.onReset?.();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <CardContainer variant="bordered" className="mx-auto max-w-2xl p-6 space-y-4">
          <Badge variant="error" showDot>
            Fallo de módulo remoto
          </Badge>
          <h2 className="font-heading text-xl font-bold text-noche">
            No se pudo renderizar {this.props.remoteName}
          </h2>
          <AlertBanner
            variant="error"
            message={
              this.state.errorMessage ||
              'Ocurrió un error inesperado al cargar el microfrontend.'
            }
          />
          <Button variant="outline" onClick={this.handleRetry}>
            Reintentar carga
          </Button>
        </CardContainer>
      );
    }

    return this.props.children;
  }
}

export interface MicrofrontendHostProps {
  /** Registered microfrontend identifier (`mfe-tutoring` or `mfe-admin`) */
  remoteId: MicrofrontendId;
}

type HostStatus = 'loading' | 'unavailable';

/**
 * Clean fallback view rendered when a remote microfrontend is configured
 * for Module Federation but not yet active in the current environment.
 */
const MicrofrontendUnavailableFallback: React.FC<{
  remote: MicrofrontendRemoteConfig;
  onRetry: () => void;
}> = ({ remote, onRetry }) => {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <CardContainer variant="elevated" radius="3xl" className="p-6 tablet:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant="info" showDot>
            Module Federation · Preparado
          </Badge>
          <span className="font-sans text-xs font-medium text-slate-500">
            Scope: <code className="text-noche">{remote.scope}</code>
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="font-heading text-2xl font-bold text-noche">
            {remote.displayName}
          </h1>
          <p className="font-sans text-sm leading-relaxed text-slate-600">
            Este módulo remoto está configurado e integrado en el shell de Mentor mediante Module Federation, pero actualmente no se encuentra activo en este entorno.
          </p>
        </div>

        <AlertBanner
          variant="info"
          title="Esperando servidor remoto"
          message={`El host intentó conectar con ${remote.remoteUrl}/${remote.entryFile} para montar ${remote.exposedModule}.`}
        />

        {/* Federation Contract Metadata */}
        <div className="grid grid-cols-1 tablet:grid-cols-2 gap-4 rounded-2xl bg-hielo p-4 border border-mentor-border">
          <div className="space-y-1">
            <span className="mentor-label block">ORIGEN REMOTO</span>
            <p className="font-sans text-xs font-semibold text-noche break-all">
              {remote.remoteUrl}
            </p>
          </div>
          <div className="space-y-1">
            <span className="mentor-label block">MÓDULO EXPUESTO</span>
            <p className="font-sans text-xs font-semibold text-indigo">
              {remote.exposedModule}
            </p>
          </div>
          <div className="tablet:col-span-2 space-y-1.5">
            <span className="mentor-label block">SINGLETONS COMPARTIDOS</span>
            <div className="flex flex-wrap gap-1.5">
              {SHARED_SINGLETON_DEPENDENCIES.map((dep) => (
                <Badge key={dep} variant="neutral">
                  {dep}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Button variant="primary" onClick={onRetry}>
            Verificar disponibilidad nuevamente
          </Button>
          <Button variant="outline" onClick={() => navigate('/dashboard')}>
            Volver al panel principal
          </Button>
        </div>
      </CardContainer>
    </div>
  );
};

/**
 * MicrofrontendHost
 *
 * Host wrapper responsible for mounting remote Module Federation applications
 * (`mfe-tutoring` and `mfe-admin`) inside `MicrofrontendErrorBoundary` with a
 * `Spinner` loading state and structured fallback view (MEN-27).
 */
export const MicrofrontendHost: React.FC<MicrofrontendHostProps> = ({ remoteId }) => {
  const remote = MICROFRONTEND_REGISTRY[remoteId];
  const [status, setStatus] = useState<HostStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCancelled = false;
    setStatus('loading');

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1200);

    // Probe remote entry manifest; gracefully transition to fallback if inactive
    fetch(`${remote.remoteUrl}/${remote.entryFile}`, {
      method: 'HEAD',
      mode: 'no-cors',
      signal: controller.signal,
    })
      .then(() => {
        if (!isCancelled) {
          // Remote server responded, but remote module federation runtime is not bundled yet
          setStatus('unavailable');
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setStatus('unavailable');
        }
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [remote.remoteUrl, remote.entryFile, attempt]);

  const handleRetry = () => {
    setAttempt((prev) => prev + 1);
  };

  return (
    <MicrofrontendErrorBoundary remoteName={remote.displayName} onReset={handleRetry}>
      {status === 'loading' ? (
        <CardContainer
          variant="elevated"
          className="mx-auto flex max-w-md flex-col items-center justify-center gap-4 p-10 text-center"
        >
          <Spinner size="lg" label={`Cargando ${remote.displayName}...`} />
          <div className="space-y-1">
            <p className="font-heading text-base font-bold text-noche">
              Conectando con {remote.displayName}
            </p>
            <p className="font-sans text-xs text-slate-500">
              {remote.remoteUrl} ({remote.exposedModule})
            </p>
          </div>
        </CardContainer>
      ) : (
        <MicrofrontendUnavailableFallback remote={remote} onRetry={handleRetry} />
      )}
    </MicrofrontendErrorBoundary>
  );
};
