export default function SettingsPageHeader({ title, description, action }) {
  return (
    <header
      className={`flex flex-col justify-between gap-4 pt-2 sm:flex-row
        sm:items-start lg:pt-4 ${
          action
            ? "lg:bg-bg lg:sticky lg:top-0 lg:z-20 lg:-mx-2 lg:px-2 lg:pb-3"
            : ""
        }`}
    >
      <div className="min-w-0">
        <h1 className="text-fg text-xl font-semibold max-lg:hidden">{title}</h1>
        {description && (
          <p className="text-fg-muted mt-0.5 max-w-2xl text-sm">
            {description}
          </p>
        )}
      </div>
      {action && (
        <div className="flex items-center gap-3 max-lg:hidden">{action}</div>
      )}
    </header>
  );
}
