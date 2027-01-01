/** The centred top of every page but the home page. */
export function PageHead({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="text-center">
      <h1 className="title-section mx-auto max-w-[20ch]">{title}</h1>
      {children && <div className="lead mx-auto mt-4 max-w-[56ch]">{children}</div>}
    </header>
  );
}
