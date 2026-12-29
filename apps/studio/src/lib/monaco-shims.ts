/**
 * Light declarations for the packages a project can use. They are typed enough
 * for the generics the blocks use (create<T>(), useForm<T>(), useMutation),
 * without shipping each package's full type tree to the browser.
 */
export const EDITOR_SHIMS = `
declare module '*.css';
declare module 'vite' {
  export function defineConfig<T>(config: T): T;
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
`;
