export default function AdminLoading() {
  return (
    <div className="p-8" aria-busy>
      <div className="skeleton h-9 w-56 rounded-lg" />
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton h-28 rounded-2xl" />
        ))}
      </div>
      <div className="skeleton mt-8 h-64 rounded-2xl" />
    </div>
  );
}
