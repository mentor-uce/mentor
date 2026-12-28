import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ServiceForm } from '@/features/tutor-services/components/ServiceForm';
import { serviceToFormValues } from '@/features/tutor-services/model/validateServiceForm';
import {
  useMyServiceQuery,
  usePublicSettingsQuery,
  useSaveServiceMutation,
} from '@/features/tutor-services/hooks/useTutorServices';
import { ServiceNotFoundError } from '@/ports';
import type { PublicSettingsPort, ServiceFormValues, TutorServicesPort } from '@/ports';
import { AlertBanner, Button, Spinner } from '@/shared/ui';
import { TUTOR_SERVICES_PATH } from './MyServicesPage';

export interface ServiceFormPageProps {
  /** Overrides the data sources (tests, Storybook). Default to the mock adapters. */
  readonly port?: TutorServicesPort;
  readonly settingsPort?: PublicSettingsPort;
}

/** Create (`/tutor/services/new`) or edit (`/tutor/services/:serviceId/edit`) a service. */
export const ServiceFormPage: React.FC<ServiceFormPageProps> = ({ port, settingsPort }) => {
  const { serviceId } = useParams<{ serviceId: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(serviceId);
  const settings = usePublicSettingsQuery(settingsPort);
  const service = useMyServiceQuery(serviceId, port);
  const save = useSaveServiceMutation(serviceId, port);

  const back = (
    <Link to={TUTOR_SERVICES_PATH} className="inline-block py-3 -my-3 font-sans text-sm font-semibold text-indigo hover:underline">
      ← Volver a mis servicios
    </Link>
  );

  const goBack = () => navigate(TUTOR_SERVICES_PATH);
  const submit = (values: ServiceFormValues) =>
    save.mutate(values, { onSuccess: goBack });

  let body: React.ReactNode;
  if (settings.isLoading || (isEdit && service.isLoading)) {
    body = (
      <div className="flex justify-center py-10" role="status">
        <Spinner />
        <span className="sr-only">Cargando el formulario</span>
      </div>
    );
  } else if (isEdit && service.error instanceof ServiceNotFoundError) {
    body = (
      <AlertBanner
        variant="warning"
        title="No encontramos este servicio"
        message="Puede que ya no exista o que no sea tuyo."
      />
    );
  } else if (settings.isError || (isEdit && service.isError) || !settings.data) {
    body = (
      <AlertBanner
        variant="error"
        title="No se pudo cargar el formulario"
        message="Revisa tu conexión e inténtalo de nuevo."
        action={
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void settings.refetch();
              if (isEdit) void service.refetch();
            }}
          >
            Reintentar
          </Button>
        }
      />
    );
  } else {
    body = (
      <>
        {save.isError && (
          <AlertBanner variant="error" message="No se pudo guardar el servicio. Inténtalo de nuevo." />
        )}
        <ServiceForm
          initial={service.data ? serviceToFormValues(service.data) : undefined}
          settings={settings.data}
          isSaving={save.isPending}
          onSubmit={submit}
          onCancel={goBack}
        />
      </>
    );
  }

  return (
    <main className="mx-auto w-full max-w-xl space-y-4 px-4 py-6">
      {back}
      <h1 className="font-heading text-2xl font-bold text-noche">
        {isEdit ? 'Editar servicio' : 'Nuevo servicio'}
      </h1>
      <p className="font-sans text-sm text-slate-600">
        {isEdit
          ? 'Actualiza los datos del servicio. Los cambios se aplican a los espacios libres.'
          : 'Publica una tutoría para que los estudiantes puedan encontrarte.'}
      </p>
      {body}
    </main>
  );
};
