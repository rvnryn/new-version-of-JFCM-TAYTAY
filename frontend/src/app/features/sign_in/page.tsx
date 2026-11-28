'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import {
  FaArrowLeft,
  FaArrowRight,
  FaCheck,
  FaChurch,
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaLock,
  FaSpinner,
  FaTriangleExclamation,
} from 'react-icons/fa6';
import { isAxiosError } from 'axios';

import FieldError from '../../../components/field-error';
import api from '../../../lib/api';
import { CachedMember, clearCachedMember, setCachedMember } from '../../../lib/member-cache';
import { useAuthStore } from '../../../lib/store';
import { validateIdentifier } from '../../../lib/validation';

type SignInResponse = {
  access_token?: string;
  token?: string;
  user?: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
};

export default function SignInPage() {
  const router = useRouter();
  const { setToken, setUser } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ identifier?: string; password?: string }>({});

  useEffect(() => {
    clearCachedMember();
    const rememberedEmail = localStorage.getItem('rememberedEmail');
    if (rememberedEmail) {
      setEmail(rememberedEmail);
      setRememberMe(true);
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const nextErrors = {
      identifier: validateIdentifier(email),
      password: password ? '' : 'Password is required.',
    };
    setFieldErrors(nextErrors);
    if (nextErrors.identifier || nextErrors.password) return;

    setIsSubmitting(true);

    try {
      const response = await api.post<SignInResponse>('/auth/login', {
        identifier: email.trim(),
        password,
      });
      const token = response.data.access_token ?? response.data.token;

      if (!token) {
        throw new Error('The sign-in service did not return an access token.');
      }

      localStorage.setItem('token', token);
      if (rememberMe) {
        localStorage.setItem('rememberedEmail', email.trim());
      } else {
        localStorage.removeItem('rememberedEmail');
      }

      setToken(token);
      if (response.data.user) {
        setUser(response.data.user);
      }

      // The login response already contains the profile needed for the first
      // render. Cache it directly so navigation isn't blocked by another
      // /auth/me round-trip; the dashboard refreshes it in the background.
      const loginUser = response.data.user;
      const cachedUser: CachedMember | null = loginUser
        ? {
            id: loginUser.id,
            full_name: loginUser.name,
            email: loginUser.email,
            role: loginUser.role,
          }
        : null;
      setCachedMember(cachedUser);

      router.push('/features/dashboard');
    } catch (caughtError) {
      if (isAxiosError<{ detail?: string; message?: string }>(caughtError)) {
        setError(
          caughtError.response?.data?.detail ??
            caughtError.response?.data?.message ??
            'We could not sign you in with those details. Please try again.'
        );
      } else if (caughtError instanceof Error) {
        setError(caughtError.message);
      } else {
        setError('Something went wrong. Please try again in a moment.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f6f1] text-[#162317] lg:grid lg:grid-cols-[minmax(0,0.88fr)_minmax(32rem,1.12fr)]">
      <section
        className="relative hidden overflow-hidden bg-[#162d1b] px-10 py-10 text-white lg:flex lg:min-h-screen lg:flex-col xl:px-[clamp(3rem,6vw,7.5rem)]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(12, 31, 18, 0.82), rgba(12, 31, 18, 0.82)), url('/images/login_background.jpg')",
          backgroundPosition: 'center',
          backgroundSize: 'cover',
        }}
      >
        <div className="inline-flex w-fit items-center gap-3 text-sm font-bold tracking-[0.16em] text-white ">
          <span className="grid h-10 w-10 place-items-center border border-white/30 bg-white/10 text-[#f6c84c]">
            <img src="/images/logo_white.png" alt="JFCM Taytay" className="h-6 w-auto sm:h-7" />
          </span>
          JFCM TAYTAY
        </div>

        <div className="my-auto max-w-xl pb-12 pl-28">
          <p className="mb-5 text-xs font-bold tracking-[0.22em] text-[#f6c84c]">MEMBER PORTAL</p>
          <h1 className="max-w-lg text-5xl font-bold leading-[1.06] tracking-normal xl:text-6xl">
            Come back to what matters.
          </h1>
          <p className="mt-7 max-w-md text-base leading-7 text-white/75">
            Continue learning, connecting, and growing with the JFCM Taytay community.
          </p>
        </div>

        <div className="flex items-center gap-3 text-sm text-white/70">
          <span className="h-px w-10 bg-[#f6c84c]" />
          Jesus First Christian Ministries
        </div>
      </section>

      <section className="flex min-h-screen flex-col px-5 py-5 sm:px-8 lg:px-[clamp(3rem,8vw,9rem)] lg:py-8">
        <header className="flex min-h-10 items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#466044] transition-colors hover:text-[#162d1b]"
          >
            <FaArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to site
          </Link>
          <div className="inline-flex items-center gap-2 lg:hidden" aria-label="JFCM Taytay home">
            <span className="grid h-9 w-9 place-items-center bg-[#162d1b] text-[#f6c84c]">
              <img src="/images/logo_white.png" alt="JFCM Taytay" className="h-6 w-auto sm:h-7" />
            </span>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-[27rem] flex-1 flex-col justify-center py-12 lg:py-16">
          <div className="mb-10">
            <p className="mb-3 text-xs font-bold tracking-[0.18em] text-[#758270]">WELCOME BACK</p>
            <h2 className="text-4xl font-bold leading-tight tracking-normal text-[#162317]">
              Sign in to your account
            </h2>
            <p className="mt-3 text-base leading-6 text-[#647061]">
              Use your JFCM member credentials to continue.
            </p>
          </div>

          <form className="space-y-6" onSubmit={handleSubmit} noValidate>
            {error && (
              <div
                className="flex gap-3 border border-[#d79975] bg-[#fff4ed] px-4 py-3.5 text-sm leading-5 text-[#843b25]"
                role="alert"
              >
                <FaTriangleExclamation className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>{error}</p>
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-bold text-[#243525]">
                Email or username
              </label>
              <div className="relative">
                <FaEnvelope
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7c8978]"
                  aria-hidden="true"
                />
                <input
                  id="email"
                  name="email"
                  type="text"
                  autoComplete="username"
                  maxLength={190}
                  value={email}
                  aria-invalid={Boolean(fieldErrors.identifier)}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setFieldErrors((current) => ({ ...current, identifier: '' }));
                    setError('');
                  }}
                  placeholder="you@example.com or username"
                  className="h-14 w-full border border-[#ccd3c9] bg-white pl-11 pr-4 text-base text-[#162317] outline-none transition-colors placeholder:text-[#8a9687] focus:border-[#3f6a43] focus:ring-2 focus:ring-[#3f6a43]/15"
                  disabled={isSubmitting}
                />
              </div>
              <FieldError message={fieldErrors.identifier} />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-4">
                <label htmlFor="password" className="text-sm font-bold text-[#243525]">
                  Password
                </label>
                <a
                  href="mailto:hello@jfcm.org"
                  className="text-sm font-bold text-[#2f6139] hover:text-[#17351d] hover:underline"
                >
                  Need help?
                </a>
              </div>
              <div className="relative">
                <FaLock
                  className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7c8978]"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  maxLength={100}
                  aria-invalid={Boolean(fieldErrors.password)}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setFieldErrors((current) => ({ ...current, password: '' }));
                    setError('');
                  }}
                  placeholder="Enter your password"
                  className="h-14 w-full border border-[#ccd3c9] bg-white pl-11 pr-14 text-base text-[#162317] outline-none transition-colors placeholder:text-[#8a9687] focus:border-[#3f6a43] focus:ring-2 focus:ring-[#3f6a43]/15"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-1.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center text-[#566653] transition-colors hover:text-[#162d1b] focus:outline-none focus:ring-2 focus:ring-[#3f6a43]/30"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  disabled={isSubmitting}
                >
                  {showPassword ? (
                    <FaEyeSlash className="h-4 w-4" />
                  ) : (
                    <FaEye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <FieldError message={fieldErrors.password} />
            </div>

            <div>
              <label className="flex w-fit cursor-pointer items-center gap-3 text-sm text-[#52614f]">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(event) => setRememberMe(event.target.checked)}
                  className="peer sr-only"
                  disabled={isSubmitting}
                />
                <span className="grid h-5 w-5 place-items-center border border-[#a8b2a5] bg-white text-white transition-colors peer-checked:border-[#286038] peer-checked:bg-[#286038] peer-focus:ring-2 peer-focus:ring-[#3f6a43]/30">
                  <FaCheck
                    className={`h-3 w-3 transition-opacity ${rememberMe ? 'opacity-100' : 'opacity-0'}`}
                    aria-hidden="true"
                  />
                </span>
                Remember my email on this device
              </label>
              <p className="ml-8 mt-1.5 text-xs leading-5 text-[#758270]">
                Only your email/username is saved — never your password.
              </p>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="flex h-14 w-full items-center justify-center gap-3 bg-[#1e512c] px-5 text-sm font-bold tracking-[0.12em] text-white transition-colors hover:bg-[#173f22] focus:outline-none focus:ring-4 focus:ring-[#1e512c]/20 disabled:cursor-not-allowed disabled:bg-[#76927a]"
            >
              {isSubmitting ? (
                <>
                  <FaSpinner className="h-4 w-4 animate-spin" aria-hidden="true" />
                  SIGNING IN...
                </>
              ) : (
                <>
                  SIGN IN
                  <FaArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <p className="mt-8 border-t border-[#d9dfd6] pt-6 text-center text-sm leading-6 text-[#6c7769]">
            Need a member account?{' '}
            <a
              href="mailto:hello@jfcm.org"
              className="font-bold text-[#2f6139] hover:text-[#17351d] hover:underline"
            >
              Contact your Administrator
            </a>
          </p>
        </div>

        <footer className="text-xs text-[#83907f]">© {new Date().getFullYear()} JFCM Taytay</footer>
      </section>
    </main>
  );
}
