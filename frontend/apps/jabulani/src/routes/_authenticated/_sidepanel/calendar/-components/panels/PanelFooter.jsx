export default function PanelFooter({ children }) {
  return (
    <div
      className="border-border bg-bg fixed right-0 bottom-0 flex w-full
        items-center gap-2 border-t px-6 py-4 lg:w-110"
    >
      {children}
    </div>
  );
}
