'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FaExternalLinkAlt,
  FaFacebook,
  FaListAlt,
  FaSpotify,
  FaYoutube,
} from 'react-icons/fa';

type Slide = {
  image: string;
  label: string;
  text: string;
};

type Belief = {
  title: string;
  text: string;
};

const navLinks = [
  { href: '#identity', label: 'Identity' },
  { href: '#mission', label: 'Mission' },
  { href: '#faith', label: 'Faith' },
  { href: '#himig-pagsamba', label: 'Himig' },
];

const slides: Slide[] = [
  {
    image: '/images/slide1.jpg',
    label: 'Win',
    text: 'We win people to the Lord Jesus Christ through the ministry of evangelism and church planting.',
  },
  {
    image: '/images/slide2.jpg',
    label: 'Train',
    text: 'We train believers to spiritual maturity and equip them for ministry.',
  },
  {
    image: '/images/slide3.jpg',
    label: 'Send',
    text: 'We send out workers to plant churches and reach the nations.',
  },
];

const beliefs: Belief[] = [
  {
    title: 'Scripture',
    text: 'We believe that the BIBLE is the infallible Word of God and the absolute authority in matters of faith and conduct.',
  },
  {
    title: 'Triune God',
    text: 'We believe that God eternally exists in three distinct persons of the Father, the Son, and the Holy Spirit.',
  },
  {
    title: 'Jesus Christ',
    text: 'We believe that the Lord Jesus Christ is the Incarnate Word who was conceived by the Holy Spirit, born of Mary who was a virgin, and who died sacrificially for our sins.',
  },
  {
    title: 'Grace',
    text: 'We believe that all men have sinned against God and that they are saved solely by grace through faith in the Lord Jesus Christ.',
  },
  {
    title: 'Holy Spirit',
    text: 'We believe that the Holy Spirit is the eternal Spirit of God sent to the church to empower it to live a holy life.',
  },
  {
    title: 'The Church',
    text: 'We believe that there is only one church, the Body of Christ, with the Lord Jesus Christ as its head.',
  },
  {
    title: 'Commission',
    text: 'We believe that the church is tasked by God to preach the gospel to all nations.',
  },
  {
    title: 'Hope',
    text: 'We believe in the rapture of the saints, the second coming of Christ, and life everlasting.',
  },
  {
    title: 'Ordinances',
    text: 'We believe in the ordinances of Water Baptism and the Breaking of Bread.',
  },
  {
    title: 'Marriage',
    text: 'We believe in the sanctity of marriage - that it is biblical, singular, and exclusively between man and woman.',
  },
];

const highlights = [
  { value: '1987', label: 'Ministry founded' },
  { value: '3', label: 'Core movement' },
  { value: '1', label: 'Christ-centered mission' },
];

const himigCards = [
  {
    title: 'Launching Videos',
    description:
      'Relive the launch of Himig Pagsamba and the songs that opened the ministry’s music journey.',
    embed: 'https://www.youtube.com/embed/0JSu7UbqhwQ',
    href: 'https://www.youtube.com/live/0JSu7UbqhwQ',
    action: 'Watch on YouTube',
    icon: FaYoutube,
  },
  {
    title: 'YouTube Playlist',
    description:
      'Worship, praise, and testimonies gathered in one place — press play and stay a while.',
    embed:
      'https://www.youtube.com/embed?listType=playlist&list=PLOw7y2edlmENgxEJeK3EPMWp12hpS4vDx',
    href: 'https://www.youtube.com/playlist?list=PLOw7y2edlmENgxEJeK3EPMWp12hpS4vDx',
    action: 'View the playlist',
    icon: FaListAlt,
  },
  {
    title: 'Spotify Album',
    description:
      'Stream the music wherever you listen, and follow the page for the latest releases.',
    embed: 'https://open.spotify.com/embed/artist/4eRxYQLHoMLWonGnWRBmCA',
    href: 'https://open.spotify.com/artist/4eRxYQLHoMLWonGnWRBmCA',
    action: 'Open in Spotify',
    icon: FaSpotify,
  },
];

function MenuIcon({ open }: { open: boolean }) {
  return (
    <span className="relative block h-5 w-6" aria-hidden="true">
      <span
        className={`absolute left-0 top-0 h-0.5 w-6 bg-current transition ${
          open ? 'translate-y-2 rotate-45' : ''
        }`}
      />
      <span
        className={`absolute left-0 top-2 h-0.5 w-6 bg-current transition ${
          open ? 'opacity-0' : ''
        }`}
      />
      <span
        className={`absolute left-0 top-4 h-0.5 w-6 bg-current transition ${
          open ? '-translate-y-2 -rotate-45' : ''
        }`}
      />
    </span>
  );
}

function ArrowIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      {direction === 'left' ? <path d="m15 18-6-6 6-6" /> : <path d="m9 18 6-6-6-6" />}
    </svg>
  );
}

function TopIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="m18 15-6-6-6 6" />
    </svg>
  );
}

export default function Home() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 420);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll);

    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const nextSlide = () => setCurrentSlide((prev) => (prev + 1) % slides.length);
  const prevSlide = () => setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const activeSlide = slides[currentSlide];

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f6f1] text-[#1d2a20]">
      <header className="fixed left-0 right-0 top-0 z-50 px-4 pt-4 sm:px-6">
        <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between rounded-full border border-white/15 bg-[#102015]/70 px-2.5 shadow-[0_18px_60px_rgba(0,0,0,0.22)] backdrop-blur-2xl ring-1 ring-white/10 sm:h-16 sm:px-3">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-full pr-3 text-white transition hover:bg-white/[0.08] sm:gap-3 sm:pr-4"
            onClick={() => setMobileMenuOpen(false)}
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.08] sm:h-11 sm:w-11">
              <img src="/images/logo_white.png" alt="JFCM Taytay" className="h-6 w-auto sm:h-7" />
            </span>
            <span className="hidden text-xs font-black uppercase tracking-[0.22em] text-white/80 sm:block">
              Taytay
            </span>
          </Link>

          <div className="hidden items-center rounded-full bg-white/[0.07] p-1 md:flex">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-full px-4 py-2 text-sm font-bold text-white/70 transition hover:bg-white/15 hover:text-white"
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <a
              href="https://www.facebook.com/jfcm.taytay"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full px-4 py-2 text-sm font-bold text-white/75 transition hover:bg-white/[0.08] hover:text-white"
            >
              Contact
            </a>
            <Link
              href="./features/sign_in"
              className="rounded-full bg-[#f4c95d] px-5 py-2.5 text-sm font-black text-[#132016] shadow-lg shadow-[#f4c95d]/25 transition hover:-translate-y-0.5 hover:bg-white"
            >
              Log In
            </Link>
          </div>

          <button
            className="grid h-10 w-10 place-items-center rounded-full text-white transition hover:bg-white/10 md:hidden"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            <MenuIcon open={mobileMenuOpen} />
          </button>
        </nav>

        <div
          className={`mx-auto mt-3 max-w-6xl rounded-[1.75rem] border border-white/15 bg-[#102015]/90 p-3 text-white shadow-2xl shadow-black/25 backdrop-blur-2xl transition md:hidden ${
            mobileMenuOpen
              ? 'translate-y-0 opacity-100'
              : 'pointer-events-none -translate-y-3 opacity-0'
          }`}
        >
          <div className="grid gap-1">
            {[...navLinks, { href: 'https://jfcmkitchen.com/', label: 'JFCM Kitchen' }].map(
              (link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target={link.href.startsWith('http') ? '_blank' : undefined}
                  rel={link.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="rounded-2xl px-4 py-3 text-sm font-bold text-white/80 transition hover:bg-white/[0.08] hover:text-white"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {link.label}
                </a>
              )
            )}
            <Link
              href="./features/sign_in"
              className="mt-2 rounded-2xl bg-[#f4c95d] px-4 py-3 text-center text-sm font-black text-[#1d2a20]"
              onClick={() => setMobileMenuOpen(false)}
            >
              Log In
            </Link>
          </div>
        </div>
      </header>

      <section className="relative min-h-[84svh] overflow-hidden bg-[#172418] pt-20 text-white sm:min-h-[760px] sm:pt-24 lg:min-h-[820px]">
        <img
          src="/images/hero.jpg"
          alt="JFCM Taytay community gathering"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-[linear-gradient(110deg,rgba(15,26,17,0.94)_0%,rgba(24,39,25,0.78)_44%,rgba(24,39,25,0.28)_100%)]" />
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[#f7f6f1] to-transparent" />

        <div className="relative z-10 mx-auto grid min-h-[calc(84svh-5rem)] max-w-7xl items-start gap-10 px-4 pb-10 pt-52 sm:min-h-[660px] sm:items-center sm:px-6 sm:pt-0 lg:min-h-[720px] lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
          <div className="max-w-3xl">
            <p className="mb-5 inline-flex border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.24em] text-[#f4c95d] backdrop-blur">
              Jesus First Christian Ministries
            </p>
            <h1 className="max-w-4xl text-5xl font-black uppercase leading-[0.94] text-white sm:text-6xl lg:text-7xl">
              JFCM Taytay
            </h1>
            <p className="mt-6 max-w-2xl text-lg font-semibold leading-relaxed text-white/90 sm:text-2xl">
              A Christ-centered community shaped by one movement: to win, to train, to send.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href="#mission"
                className="bg-[#f4c95d] px-6 py-4 text-center text-sm font-extrabold uppercase tracking-[0.18em] text-[#1d2a20] shadow-xl shadow-black/20 transition hover:-translate-y-0.5 hover:bg-white"
              >
                Explore Mission
              </a>
              <a
                href="https://www.facebook.com/jfcm.taytay"
                target="_blank"
                rel="noopener noreferrer"
                className="border border-white/30 bg-white/10 px-6 py-4 text-center text-sm font-extrabold uppercase tracking-[0.18em] text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white hover:text-[#1d2a20]"
              >
                Connect With Us
              </a>
            </div>
          </div>

          <div className="hidden gap-3 sm:grid sm:grid-cols-3 lg:self-center">
            {highlights.map((item) => (
              <div
                key={item.label}
                className="border border-white/20 bg-white/10 p-4 backdrop-blur-xl"
              >
                <p className="text-3xl font-black text-[#f4c95d]">{item.value}</p>
                <p className="mt-1 text-sm font-semibold text-white/75">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="identity" className="scroll-mt-28 bg-[#f7f6f1] py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
          <div className="relative min-h-[420px] overflow-hidden bg-[#20311f]">
            <img
              src="/images/logo_who_we_are.jpg"
              alt="JFCM Taytay identity mark"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#20311f]/70 via-transparent to-transparent" />
            <p className="absolute bottom-6 left-6 right-6 text-lg font-bold text-white">
              Established to plant churches, build schools, and serve communities with the gospel.
            </p>
          </div>

          <div className="flex flex-col justify-center">
            <p className="text-sm font-black uppercase tracking-[0.22em] text-[#d4573f]">
              Who We Are
            </p>
            <h2 className="mt-4 max-w-3xl text-4xl font-black leading-tight text-[#20311f] sm:text-5xl">
              A ministry built for formation, mission, and public good.
            </h2>
            <div className="mt-8 grid gap-5 text-lg leading-relaxed text-[#384735]">
              <p>
                The Jesus First Christian Ministries, Inc. (JFCM) is a church-planting ministry
                founded in June 1987 in the Middle East.
              </p>
              <p>
                It was registered with the Philippine Exchange Commission on May 31, 1989 as a
                non-denominational, non-profit, religious Christian organization. It is authorized
                to plant churches, build schools and engage in missions and civic activities that
                seek to promote the general well-being of man.
              </p>
            </div>
            <div className="mt-10 grid gap-3 sm:grid-cols-3">
              {['Church planting', 'Spiritual maturity', 'Community mission'].map((item) => (
                <div
                  key={item}
                  className="border-l-4 border-[#f4c95d] bg-white px-4 py-3 shadow-sm"
                >
                  <p className="text-sm font-extrabold text-[#20311f]">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_0.9fr] lg:px-8">
          <div className="order-2 flex flex-col justify-center lg:order-1">
            <p className="text-sm font-black uppercase tracking-[0.22em] text-[#1f7a75]">
              Why We Exist
            </p>
            <h2 className="mt-4 max-w-3xl text-4xl font-black leading-tight text-[#20311f] sm:text-5xl">
              To glorify God by helping people move from encounter to calling.
            </h2>
            <p className="mt-8 text-lg leading-relaxed text-[#384735]">
              The Jesus First Christian Ministries exists to glorify God. This, it seeks to do by
              bringing people to Christ; by training them unto spiritual maturity; by equipping them
              to do ministry and mission; and by enabling them to fulfill their calling in life.
            </p>
          </div>

          <div className="order-1 overflow-hidden bg-[#20311f] lg:order-2">
            <img
              src="/images/logo_why_we_exist.jpg"
              alt="JFCM Taytay ministry symbol"
              className="h-full min-h-[360px] w-full object-cover transition duration-700 hover:scale-105"
            />
          </div>
        </div>
      </section>

      <section id="mission" className="scroll-mt-28 bg-[#20311f] py-20 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-end">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.22em] text-[#f4c95d]">
                Mission In Action
              </p>
              <h2 className="mt-4 text-4xl font-black leading-tight sm:text-5xl">
                Win. Train. Send.
              </h2>
            </div>
            <p className="max-w-3xl text-lg leading-relaxed text-white/75 lg:justify-self-end">
              A simple mission becomes a living rhythm through evangelism, discipleship, ministry,
              and sending workers into places where hope is needed.
            </p>
          </div>

          <div className="grid overflow-hidden border border-white/20 bg-white/[0.04] lg:grid-cols-[1.15fr_0.85fr]">
            <div className="relative min-h-[430px] overflow-hidden">
              {slides.map((slide, idx) => (
                <img
                  key={slide.image}
                  src={slide.image}
                  alt={`${slide.label} mission`}
                  className={`absolute inset-0 h-full w-full object-cover transition duration-700 ${
                    idx === currentSlide ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
                  }`}
                />
              ))}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between gap-3">
                <button
                  onClick={prevSlide}
                  className="grid h-12 w-12 place-items-center border border-white/25 bg-black/25 text-white backdrop-blur transition hover:bg-white hover:text-[#20311f]"
                  aria-label="Previous slide"
                >
                  <ArrowIcon direction="left" />
                </button>
                <button
                  onClick={nextSlide}
                  className="grid h-12 w-12 place-items-center border border-white/25 bg-black/25 text-white backdrop-blur transition hover:bg-white hover:text-[#20311f]"
                  aria-label="Next slide"
                >
                  <ArrowIcon direction="right" />
                </button>
              </div>
            </div>

            <div className="flex min-h-[430px] flex-col justify-between p-6 sm:p-8 lg:p-10">
              <div>
                <p className="text-sm font-black uppercase tracking-[0.22em] text-[#f4c95d]">
                  {activeSlide.label}
                </p>
                <p className="mt-6 text-3xl font-black leading-tight sm:text-4xl">
                  {activeSlide.text}
                </p>
              </div>

              <div className="mt-10 grid gap-3">
                {slides.map((slide, idx) => (
                  <button
                    key={slide.label}
                    onClick={() => setCurrentSlide(idx)}
                    className={`grid grid-cols-[auto_1fr] items-center gap-4 border p-4 text-left transition ${
                      idx === currentSlide
                        ? 'border-[#f4c95d] bg-[#f4c95d] text-[#20311f]'
                        : 'border-white/20 bg-white/[0.03] text-white hover:border-white/40 hover:bg-white/[0.08]'
                    }`}
                    aria-label={`Show ${slide.label}`}
                  >
                    <span className="grid h-9 w-9 place-items-center bg-current/10 text-sm font-black">
                      {idx + 1}
                    </span>
                    <span className="font-extrabold">{slide.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="faith" className="scroll-mt-28 bg-[#f7f6f1] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-3xl text-center">
            <p className="text-sm font-black uppercase tracking-[0.22em] text-[#d4573f]">
              Statement Of Faith
            </p>
            <h2 className="mt-4 text-4xl font-black leading-tight text-[#20311f] sm:text-5xl">
              The convictions that shape our worship and witness.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {beliefs.map((belief, idx) => (
              <article
                key={belief.title}
                className="group border border-[#d8ddd2] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-[#20311f] hover:shadow-xl"
              >
                <div className="flex items-start gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center bg-[#20311f] text-sm font-black text-white transition group-hover:bg-[#f4c95d] group-hover:text-[#20311f]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="text-lg font-black text-[#20311f]">{belief.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#4a5846]">{belief.text}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="himig-pagsamba"
        className="scroll-mt-28 bg-[#1b3020] py-20 text-white sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.22em] text-[#f4c95d]">
                Himig Pagsamba
              </p>
              <h2 className="mt-4 max-w-2xl text-4xl font-black leading-tight sm:text-5xl">
                Music that carries the congregation into worship.
              </h2>
            </div>
            <p className="max-w-2xl text-lg leading-relaxed text-white/70 lg:justify-self-end">
              Watch the launching video, listen to the full playlist, and stream the
              music on Spotify — all in one place.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {himigCards.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className="group flex flex-col overflow-hidden border border-white/15 bg-white/[0.04] transition hover:-translate-y-1 hover:border-[#f4c95d]/70 hover:bg-white/[0.07]"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-black/50">
                    <iframe
                      src={card.embed}
                      title={card.title}
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="absolute inset-0 h-full w-full border-0"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center bg-[#f4c95d] text-[#20311f]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <h3 className="text-xl font-black">{card.title}</h3>
                    </div>
                    <p className="mt-4 flex-1 text-sm leading-relaxed text-white/65">
                      {card.description}
                    </p>
                    <a
                      href={card.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-6 inline-flex items-center justify-center gap-2 border border-white/25 px-4 py-3 text-xs font-black uppercase tracking-[0.14em] transition group-hover:border-[#f4c95d] group-hover:bg-[#f4c95d] group-hover:text-[#20311f]"
                    >
                      {card.action}
                      <FaExternalLinkAlt className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-center lg:px-8">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.22em] text-[#1f7a75]">
              Join The Mission
            </p>
            <h2 className="mt-3 max-w-3xl text-3xl font-black leading-tight text-[#20311f] sm:text-4xl">
              Be part of a community dedicated to winning souls, training believers, and sending
              workers.
            </h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
            <Link
              href="/features/sign_in"
              className="bg-[#20311f] px-6 py-4 text-center text-sm font-extrabold uppercase tracking-[0.18em] text-white transition hover:-translate-y-0.5 hover:bg-[#1f7a75]"
            >
              Get Started
            </Link>
            <a
              href="https://jfcmkitchen.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="border border-[#20311f]/20 px-6 py-4 text-center text-sm font-extrabold uppercase tracking-[0.18em] text-[#20311f] transition hover:-translate-y-0.5 hover:border-[#20311f] hover:bg-[#f7f6f1]"
            >
              JFCM Kitchen
            </a>
          </div>
        </div>
      </section>

      <footer className="bg-[#142116] py-12 text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 md:grid-cols-[1.1fr_0.7fr_0.7fr] lg:px-8">
          <div>
            <img src="/images/logo_green.png" alt="JFCM Taytay" className="h-14 w-auto" />
            <h3 className="mt-5 max-w-sm text-xl font-black uppercase leading-tight">
              Jesus First Christian Ministries Taytay, Rizal
            </h3>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/60">
              Teaching, forming, and sending people in the life and mission of Jesus Christ.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-black uppercase tracking-[0.2em] text-[#f4c95d]">
              Quick Links
            </h4>
            <ul className="mt-5 grid gap-3 text-sm font-semibold text-white/70">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className="transition hover:text-white">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-black uppercase tracking-[0.2em] text-[#f4c95d] mb-3">
              Connect
            </h4>

            <a
              href="https://www.facebook.com/jfcm.taytay"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-white hover:text-[#1877F2] transition-colors duration-300"
            >
              <FaFacebook className="w-6 h-6 flex-shrink-0" />
              <span>Facebook</span>
            </a>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-7xl border-t border-white/10 px-4 pt-6 text-sm text-white/50 sm:px-6 lg:px-8">
          <p>&copy; 2026 JFCM Taytay. All rights reserved.</p>
        </div>
      </footer>

      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 z-40 grid h-12 w-12 place-items-center bg-[#f4c95d] text-[#20311f] shadow-2xl shadow-black/20 transition hover:-translate-y-1 hover:bg-white"
          aria-label="Scroll to top"
        >
          <TopIcon />
        </button>
      )}
    </div>
  );
}
