/* The building itself: 14 floors of flats, one window for each. */
const FLOORS = Array.from({ length: 14 }, (_, i) => 14 - i)

export default function Building({ status, mine, className = '' }) {
  return (
    <div className={`flex flex-col ${className}`} aria-hidden>
      <div className="ml-[62%] h-[4%] w-1/5 rounded-t bg-night dark:bg-black" />
      <div className="flex min-h-0 flex-1 flex-col gap-[1.4%] rounded-t-xl bg-night px-[7%] pt-[6%] dark:bg-black">
        {FLOORS.map(floor => (
          <div key={floor} className="grid flex-1 grid-cols-6 gap-[5%]">
            {[...'ABCDEF'].map((unit, u) => {
              const s = status?.[floor + unit] ?? (status ? 'none' : (floor * 5 + u * 7) % 9 === 0 ? 'none' : 'paid')
              const color = mine === floor + unit ? 'bg-ember' : s === 'paid' ? ((floor * 3 + u * 5) % 4 ? 'bg-sun' : 'bg-[#fff0c9]') : 'bg-[#45423d]'
              return <span key={unit} className={`window rounded-[2px] ${color}`} style={{ '--n': floor + ((u * 7 + floor) % 5) * 0.7 }} />
            })}
          </div>
        ))}
        <div className="mx-auto mt-1 h-[5%] w-1/5 rounded-t bg-sun" />
      </div>
    </div>
  )
}
