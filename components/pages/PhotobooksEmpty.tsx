// What the Photobooks page says while there is no book to show. The 3D room shows the same card.

export default function PhotobooksEmpty() {
  return (
    <div className="w-full max-w-2xl">
      <div className="paper-texture bg-[#f4f1ea] p-12 md:p-16 rounded-lg shadow-2xl text-center animate-fade-in">
        <h1 className="text-4xl md:text-5xl lg:text-6xl text-stone-900 font-serif font-normal mb-6 max-md:leading-tight">
          Photobooks
        </h1>
        <p className="text-lg md:text-xl text-stone-700 font-serif italic">
          Coming Soon
        </p>
        <div className="mt-8 text-stone-600 font-serif text-sm md:text-base">
          <p>
            A curated collection of visual stories and memories, bound and preserved.
          </p>
        </div>
      </div>
    </div>
  );
}
