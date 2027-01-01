import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { usePublicProfileQuery } from '@/features/identity';
import { AlertBanner, Avatar, Badge, Button, CardContainer, Spinner } from '@/shared/ui';

/**
 * Public tutor profile (`/tutors/:id`, MEN-263).
 * Shows only what `GET /users/{id}/public-profile` returns: name, career and tutor status.
 */
export const PublicTutorProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const profile = usePublicProfileQuery(id);

  const backLink = (
    <Link to="/search" className="inline-block py-3 -my-3 font-sans text-sm font-semibold text-indigo hover:underline">
      ← Volver a la búsqueda
    </Link>
  );

  if (profile.isLoading) {
    return (
      <div className="flex justify-center py-16" role="status">
        <Spinner />
        <span className="sr-only">Cargando perfil</span>
      </div>
    );
  }

  if (profile.error?.statusCode === 404) {
    return (
      <div className="space-y-4">
        {backLink}
        <AlertBanner
          variant="warning"
          title="No encontramos este perfil"
          message="Es posible que el usuario ya no exista. Vuelve a la búsqueda para ver otras tutorías."
        />
      </div>
    );
  }

  if (profile.isError || !profile.data) {
    return (
      <div className="space-y-4">
        {backLink}
        <AlertBanner
          variant="error"
          title="No se pudo cargar el perfil"
          message="Inténtalo de nuevo en unos segundos."
          action={
            <Button size="sm" variant="outline" onClick={() => void profile.refetch()}>
              Reintentar
            </Button>
          }
        />
      </div>
    );
  }

  const { fullName, career, isTutor } = profile.data;

  return (
    <div className="space-y-6">
      {backLink}
      <CardContainer>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={fullName} size="lg" />
          <div className="space-y-1">
            <h1 className="font-heading text-2xl font-bold text-noche tablet:text-3xl">
              {fullName}
            </h1>
            <p className="font-sans text-sm text-slate-600">{career || 'Carrera no indicada'}</p>
            <Badge variant={isTutor ? 'confirmed' : 'info'}>
              {isTutor ? 'Tutor' : 'Estudiante'}
            </Badge>
          </div>
        </div>
      </CardContainer>
    </div>
  );
};
