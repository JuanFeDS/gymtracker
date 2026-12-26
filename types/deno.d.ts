// Lo mínimo de Deno que usan las funciones, para comprobar sus tipos con tsc.
declare const Deno: {
    serve(handler: (request: Request) => Response | Promise<Response>): void;
    env: { get(name: string): string | undefined };
};

declare module 'jsr:@supabase/functions-js/edge-runtime.d.ts';

declare module 'npm:@supabase/supabase-js@2' {
    export * from '@supabase/supabase-js';
}

declare module 'npm:web-push@3.6.7' {
    const webpush: {
        setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
        sendNotification(
            subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
            payload: string,
            options: { TTL: number; urgency: string }
        ): Promise<unknown>;
    };
    export default webpush;
}

declare module 'npm:google-auth-library@9' {
    export class JWT {
        constructor(options: { email: string; key: string; scopes: string[] });
        authorize(): Promise<{ access_token?: string | null }>;
    }
}
