import { Link } from 'react-router-dom';

function MusicIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-9 w-9" aria-hidden="true">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

function PeopleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-9 w-9" aria-hidden="true">
      <circle cx="12" cy="8" r="3" />
      <path d="M5 20v-1a7 7 0 0114 0v1H5z" />
      <path d="M5 11a3 3 0 01-1 5.8M19 11a3 3 0 011 5.8" />
      <path d="M2 20v-1a5 5 0 013-4.6M22 20v-1a5 5 0 00-3-4.6" />
    </svg>
  );
}

function TrophyIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-9 w-9" aria-hidden="true">
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4z" />
      <path d="M7 6H4v2a4 4 0 004 4M17 6h3v2a4 4 0 01-4 4" />
    </svg>
  );
}

function TheatreIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-9 w-9" aria-hidden="true">
      <path d="M3 5l9-2 2 10a5 5 0 01-4 5.8l-1 .2a5 5 0 01-5-4L3 5z" />
      <path d="M14 7l7-1-1 9a5 5 0 01-5 4M7 9h.01M11 8h.01M7 13c1.2.6 2.4.4 3.2-.5M17 10h.01M19 13c-.8.8-1.9 1.1-3 .8" />
    </svg>
  );
}

const categories = [
  { name: 'Concerts', Icon: MusicIcon },
  { name: 'Conferences', Icon: PeopleIcon },
  { name: 'Sports', Icon: TrophyIcon },
  { name: 'Theatre', Icon: TheatreIcon },
];

export default function LandingPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <section
        aria-labelledby="landing-heading"
        className="grid items-center gap-10 py-12 md:grid-cols-2 md:gap-12 md:py-16 lg:gap-16 lg:py-20"
      >
        <div>
          <h1 id="landing-heading" className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Discover events.
            <br />
            Book your next experience.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-7 text-slate-600 sm:text-xl">
            Explore concerts, conferences, sports and more.
            <br className="hidden sm:block" />
            {' '}Find your next event and book tickets with ease.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/login"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
            >
              Browse Events
            </Link>
            <Link
              to="/register"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-indigo-600 bg-white px-6 py-3 text-base font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
            >
              Create an account
            </Link>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl shadow-lg">
          <img
            src="/images/concert-crowd.webp"
            alt="Concert crowd under purple and pink stage lighting"
            className="aspect-[1.65/1] w-full object-cover"
            width="1000"
            height="667"
            fetchPriority="high"
          />
        </div>
      </section>

      <section aria-labelledby="categories-heading" className="pb-14 sm:pb-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="categories-heading" className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Find your next experience
          </h2>
          <p className="mt-3 text-base text-slate-600 sm:text-lg">
            Sign in to explore upcoming events and book your tickets.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {categories.map(({ name, Icon }) => (
            <article
              key={name}
              className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-5 text-center shadow-sm"
            >
              <span className="text-indigo-600">
                <Icon />
              </span>
              <h3 className="text-base font-bold text-slate-900 sm:text-lg">{name}</h3>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
