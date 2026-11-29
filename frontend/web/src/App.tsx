export default function App() {
  return (
    <div className="min-h-screen bg-hielo text-noche flex items-center justify-center p-6">
      <div className="mentor-card max-w-md w-full p-8 space-y-4">
        <span className="mentor-label block">Mentor Design System</span>
        <h1 className="font-heading text-2xl font-bold text-noche">
          Mentor Web Application
        </h1>
        <p className="font-sans text-sm text-slate-600 leading-relaxed">
          Visual design tokens configured for the Mentor peer-tutoring platform
          at Universidad Central del Ecuador.
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-turquesa-soft text-turquesa-profundo">
            Confirmada
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-cielo-soft text-noche">
            Online
          </span>
        </div>
        <button type="button" className="mentor-btn-primary w-full">
          Ingresar como Estudiante
        </button>
      </div>
    </div>
  );
}
