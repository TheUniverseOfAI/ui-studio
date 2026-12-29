/**
 * Light declarations for the packages a project can use. They are typed enough
 * for the generics the blocks use (create<T>(), useForm<T>(), useMutation),
 * without shipping each package's full type tree to the browser.
 */
export const EDITOR_SHIMS = `
declare module '*.css';
declare module 'vite' {
  export function defineConfig<T>(config: T): T;
  export function loadEnv(mode: string, envDir: string | false, prefixes?: string | string[]): Record<string, string>;
  export interface Plugin {
    name: string;
    apply?: 'build' | 'serve';
    configResolved?: (config: { mode: string; root: string; envDir: string | false }) => void;
    transformIndexHtml?: () => { tag: string; attrs: Record<string, string | boolean | undefined>; injectTo: 'head' | 'head-prepend' | 'body' | 'body-prepend' }[];
    generateBundle?: (this: { emitFile(file: { type: 'asset'; fileName: string; source: string }): string }) => void;
  }
}
declare module '@vitejs/plugin-react' {
  export default function react(options?: unknown): unknown;
}
declare module 'react-dom' {
  export function render(element: import('react').ReactNode, container: Element | DocumentFragment | null, callback?: () => void): void;
  export function unmountComponentAtNode(container: Element | DocumentFragment): boolean;
  export function createPortal(children: import('react').ReactNode, container: Element | DocumentFragment): import('react').ReactPortal;
  const ReactDOM: { render: typeof render; unmountComponentAtNode: typeof unmountComponentAtNode; createPortal: typeof createPortal };
  export default ReactDOM;
}
declare module 'react-dom/client' {
  export interface Root { render(children: import('react').ReactNode): void; unmount(): void }
  export function createRoot(container: Element | DocumentFragment, options?: unknown): Root;
  export function hydrateRoot(container: Element | Document, initialChildren: import('react').ReactNode, options?: unknown): Root;
}
declare module 'zustand' {
  type SetState<T> = (partial: Partial<T> | ((state: T) => Partial<T>), replace?: boolean) => void;
  export type StateCreator<T> = (set: SetState<T>, get: () => T, api: unknown) => T;
  export interface UseBoundStore<T> {
    (): T;
    <U>(selector: (state: T) => U): U;
    getState(): T;
    setState: SetState<T>;
    subscribe(listener: (state: T, previous: T) => void): () => void;
  }
  export function create<T>(): (initializer: StateCreator<T>) => UseBoundStore<T>;
  export function create<T>(initializer: StateCreator<T>): UseBoundStore<T>;
  export function useStore<T, U>(api: { getState(): T }, selector: (state: T) => U): U;
}
declare module 'zustand/vanilla' {
  type SetState<T> = (partial: Partial<T> | ((state: T) => Partial<T>), replace?: boolean) => void;
  export interface StoreApi<T> { getState(): T; setState: SetState<T>; subscribe(listener: (state: T, previous: T) => void): () => void }
  export function createStore<T>(initializer: (set: SetState<T>, get: () => T, api: StoreApi<T>) => T): StoreApi<T>;
}
declare module 'zustand/middleware' {
  export const persist: any;
  export const devtools: any;
  export const createJSONStorage: any;
}
declare module '@tanstack/react-query' {
  export class QueryClient { constructor(options?: unknown); invalidateQueries(filters?: unknown): Promise<void>; [key: string]: any }
  export function QueryClientProvider(props: { client: QueryClient; children?: import('react').ReactNode }): import('react').ReactElement;
  export function useQueryClient(): QueryClient;
  export interface UseQueryResult<TData, TError> { data: TData | undefined; error: TError | null; isLoading: boolean; isPending: boolean; isError: boolean; isSuccess: boolean; isFetching: boolean; refetch(): Promise<unknown> }
  export function useQuery<TData = unknown, TError = Error>(options: { queryKey: readonly unknown[]; queryFn: (context: any) => Promise<TData> | TData; enabled?: boolean; staleTime?: number; [key: string]: any }): UseQueryResult<TData, TError>;
  export interface UseMutationResult<TData, TError, TVariables> { mutate(variables: TVariables, options?: unknown): void; mutateAsync(variables: TVariables, options?: unknown): Promise<TData>; data: TData | undefined; error: TError | null; isPending: boolean; isLoading: boolean; isError: boolean; isSuccess: boolean; reset(): void }
  export function useMutation<TData = unknown, TError = Error, TVariables = void>(options: { mutationFn: (variables: TVariables) => Promise<TData>; onSuccess?: (data: TData, variables: TVariables, ...rest: any[]) => unknown; onError?: (error: TError, variables: TVariables, ...rest: any[]) => unknown; [key: string]: any }): UseMutationResult<TData, TError, TVariables>;
}
declare module 'axios' {
  export interface AxiosResponse<T = any> { data: T; status: number; headers: Record<string, string> }
  export interface AxiosInstance {
    request<T = any>(config: { url?: string; method?: string; data?: unknown; params?: unknown; headers?: Record<string, string> }): Promise<AxiosResponse<T>>;
    get<T = any>(url: string, config?: unknown): Promise<AxiosResponse<T>>;
    post<T = any>(url: string, data?: unknown, config?: unknown): Promise<AxiosResponse<T>>;
    put<T = any>(url: string, data?: unknown, config?: unknown): Promise<AxiosResponse<T>>;
    delete<T = any>(url: string, config?: unknown): Promise<AxiosResponse<T>>;
    interceptors: { request: { use(fn: (config: any) => any): number }; response: { use(ok: (r: any) => any, err?: (e: any) => any): number } };
  }
  const axios: AxiosInstance & { create(config?: { baseURL?: string; headers?: Record<string, string>; timeout?: number }): AxiosInstance };
  export default axios;
}
declare module 'react-hook-form' {
  export interface FieldError { message?: string; type?: string }
  export interface UseFormReturn<T> {
    register(name: keyof T & string, options?: unknown): { name: string; onChange: (e: unknown) => unknown; onBlur: (e: unknown) => unknown; ref: (el: unknown) => void };
    handleSubmit(onValid: (values: T) => unknown): (event?: unknown) => Promise<void>;
    reset(values?: Partial<T>): void;
    setValue(name: keyof T & string, value: unknown): void;
    watch(): T;
    formState: { errors: Partial<Record<keyof T, FieldError>>; isSubmitting: boolean; isValid: boolean; isDirty: boolean };
  }
  export function useForm<T extends Record<string, any> = Record<string, any>>(options?: { resolver?: unknown; defaultValues?: Partial<T>; mode?: string }): UseFormReturn<T>;
}
declare module '@hookform/resolvers/zod' {
  export function zodResolver(schema: unknown): any;
}
declare module 'zod' {
  export const z: any;
}
declare module 'react-router' {
  type ReactNode = import('react').ReactNode;
  export interface RouterState { location: { pathname: string; search: string; hash: string } }
  export interface DataRouter { state: RouterState; navigate(to: string, options?: { replace?: boolean }): Promise<void>; subscribe(fn: (state: RouterState) => void): () => void }
  export interface RouteObject { path?: string; element?: ReactNode; errorElement?: ReactNode; children?: RouteObject[]; index?: boolean }
  export function createHashRouter(routes: RouteObject[], options?: unknown): DataRouter;
  export function createBrowserRouter(routes: RouteObject[], options?: unknown): DataRouter;
  export function RouterProvider(props: { router: DataRouter }): import('react').ReactElement;
  export function Navigate(props: { to: string; replace?: boolean }): null;
  export function Link(props: { to: string; className?: string; children?: ReactNode }): import('react').ReactElement;
  export function NavLink(props: { to: string; className?: string | ((s: { isActive: boolean }) => string); children?: ReactNode }): import('react').ReactElement;
  export function Outlet(): import('react').ReactElement | null;
  export function useNavigate(): (to: string, options?: { replace?: boolean }) => void;
  export function useParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T;
  export function useLocation(): { pathname: string; search: string; hash: string };
}
declare module 'react-router-dom' {
  type ReactNode = import('react').ReactNode;
  export interface RouterState { location: { pathname: string; search: string; hash: string } }
  export interface DataRouter { state: RouterState; navigate(to: string, options?: { replace?: boolean }): Promise<void>; subscribe(fn: (state: RouterState) => void): () => void }
  export interface RouteObject { path?: string; element?: ReactNode; errorElement?: ReactNode; children?: RouteObject[]; index?: boolean }
  export function createHashRouter(routes: RouteObject[], options?: unknown): DataRouter;
  export function createBrowserRouter(routes: RouteObject[], options?: unknown): DataRouter;
  export function RouterProvider(props: { router: DataRouter }): import('react').ReactElement;
  export function Navigate(props: { to: string; replace?: boolean }): null;
  export function Link(props: { to: string; className?: string; children?: ReactNode }): import('react').ReactElement;
  export function NavLink(props: { to: string; className?: string | ((s: { isActive: boolean }) => string); children?: ReactNode }): import('react').ReactElement;
  export function Outlet(): import('react').ReactElement | null;
  export function useNavigate(): (to: string, options?: { replace?: boolean }) => void;
  export function useParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T;
  export function useLocation(): { pathname: string; search: string; hash: string };
}
declare module 'react-redux' {
  export type TypedUseSelectorHook<S> = <T>(selector: (state: S) => T) => T;
  export function Provider(props: { store: unknown; children?: import('react').ReactNode }): import('react').ReactElement;
  export function useDispatch<D = (action: unknown) => unknown>(): D;
  export function useSelector<S, T>(selector: (state: S) => T): T;
}
declare module '@reduxjs/toolkit' {
  export interface PayloadAction<P = void> { type: string; payload: P }
  type Reducers<S> = Record<string, (state: S, action: PayloadAction<any>) => void | S>;
  type ActionsOf<R> = { [K in keyof R]: R[K] extends (state: any) => any ? () => PayloadAction<void> : R[K] extends (state: any, action: PayloadAction<infer P>) => any ? (payload: P) => PayloadAction<P> : never };
  export interface Slice<S, R> { name: string; reducer: (state: S | undefined, action: unknown) => S; actions: ActionsOf<R> }
  export function createSlice<S, R extends Reducers<S>>(options: { name: string; initialState: S; reducers: R & Reducers<S> }): Slice<S, R>;
  export function configureStore<M extends Record<string, (state: any, action: any) => any>>(options: { reducer: M }): { getState(): { [K in keyof M]: ReturnType<M[K]> }; dispatch: (action: unknown) => unknown; subscribe(fn: () => void): () => void };
}
declare module 'swr' {
  export interface SWRResponse<T> { data: T | undefined; error: unknown; isLoading: boolean; isValidating: boolean; mutate(): Promise<T | undefined> }
  export default function useSWR<T>(key: string | null, fetcher: () => Promise<T>, options?: unknown): SWRResponse<T>;
}
declare module 'swr/mutation' {
  export default function useSWRMutation<T, A>(key: string, fetcher: (key: string, options: { arg: A }) => Promise<T>, options?: { onSuccess?: (data: T) => void; onError?: (error: unknown) => void; throwOnError?: boolean }): { trigger(arg: A): Promise<T | undefined>; isMutating: boolean; error: unknown; data: T | undefined; reset(): void };
}
declare module '@testing-library/react' {
  export function render(ui: import('react').ReactElement): { container: HTMLElement; unmount(): void; rerender(ui: import('react').ReactElement): void };
  export const screen: { getByRole(role: string, options?: unknown): HTMLElement; queryByRole(role: string, options?: unknown): HTMLElement | null; getByText(text: string | RegExp): HTMLElement };
}
declare module 'vitest' {
  export function describe(name: string, fn: () => void): void;
  export function it(name: string, fn: () => void | Promise<void>, timeout?: number): void;
  export const test: typeof it;
  export function expect(value: unknown): any;
  export function beforeEach(fn: () => void | Promise<void>): void;
  export const vi: any;
}
declare module 'vitest/config' {
  export function defineConfig<T>(config: T): T;
}
declare module 'posthog-js' {
  export interface PostHog {
    init(key: string, options?: Record<string, unknown>): void;
    capture(event: string, properties?: Record<string, unknown>): void;
    identify(id: string, properties?: Record<string, unknown>): void;
    onFeatureFlags(callback: () => void): void;
    isFeatureEnabled(key: string): boolean | undefined;
    reset(): void;
  }
  const posthog: PostHog;
  export default posthog;
}
declare module '@sentry/react' {
  export function init(options: Record<string, unknown>): void;
  export function captureException(error: unknown, context?: unknown): string;
  export function setUser(user: { id?: string; email?: string } | null): void;
}
declare module '@sentry/browser' {
  export function init(options: Record<string, unknown>): void;
  export function captureException(error: unknown, context?: unknown): string;
  export function setUser(user: { id?: string; email?: string } | null): void;
}
declare module '@supabase/supabase-js' {
  export type SupabaseClient = any;
  export function createClient(url: string, key: string, options?: unknown): any;
}
declare module 'firebase/app' {
  export function initializeApp(options: Record<string, string>): any;
  export function getApps(): any[];
}
declare module 'firebase/firestore' {
  export type Firestore = any;
  export const getFirestore: (app?: unknown) => any;
  export const collection: (db: unknown, path: string) => any;
  export const getDocs: (ref: unknown) => Promise<{ docs: { id: string; data: () => Record<string, unknown> }[] }>;
  export const addDoc: (ref: unknown, data: Record<string, unknown>) => Promise<{ id: string }>;
}
declare module 'firebase/auth' {
  export type Auth = any;
  export const getAuth: (app?: unknown) => any;
  export const signInWithEmailAndPassword: (auth: unknown, email: string, password: string) => Promise<{ user: any }>;
  export const signInWithPopup: (auth: unknown, provider: unknown) => Promise<{ user: any }>;
  export const signOut: (auth: unknown) => Promise<void>;
  export class GoogleAuthProvider {}
  export class GithubAuthProvider {}
}
declare module '@auth0/auth0-spa-js' {
  export type Auth0Client = any;
  export function createAuth0Client(options: unknown): Promise<any>;
}
declare module '@clerk/clerk-js' {
  export class Clerk {
    constructor(key: string);
    load(options?: unknown): Promise<void>;
    client: any;
    user: any;
    session: any;
    setActive(params: unknown): Promise<void>;
    signOut(): Promise<void>;
  }
}
declare module '@launchdarkly/js-client-sdk' {
  export type LDClient = any;
  export function createClient(clientSideId: string, context: unknown, options?: unknown): any;
}
declare module 'pusher-js' {
  export default class Pusher {
    constructor(key: string, options?: unknown);
    subscribe(channel: string): { bind_global(callback: (event: string, data: unknown) => void): void; bind(event: string, callback: (data: unknown) => void): void };
    unsubscribe(channel: string): void;
  }
}
`;
