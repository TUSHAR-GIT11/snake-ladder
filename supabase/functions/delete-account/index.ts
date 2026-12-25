import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return Response.json(
      { error: 'Method not allowed.' },
      { status: 405, headers: corsHeaders },
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error('[delete-account] Missing required Supabase environment secrets');
    return Response.json(
      { error: 'The account deletion service is not configured.' },
      { status: 500, headers: corsHeaders },
    );
  }

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return Response.json(
      { error: 'Authentication required.' },
      { status: 401, headers: corsHeaders },
    );
  }

  const accessToken = authorization.slice('Bearer '.length).trim();
  if (!accessToken) {
    return Response.json(
      { error: 'Authentication required.' },
      { status: 401, headers: corsHeaders },
    );
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(accessToken);
  if (authError || !authData.user) {
    return Response.json(
      { error: 'Your session is invalid or has expired.' },
      { status: 401, headers: corsHeaders },
    );
  }

  const userId = authData.user.id;
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: cleanupError } = await adminClient.rpc('delete_user_data', {
    p_user_id: userId,
  });
  if (cleanupError) {
    console.error('[delete-account] Public data cleanup failed', cleanupError.message);
    return Response.json(
      { error: 'Your account data could not be deleted. Please try again.' },
      { status: 500, headers: corsHeaders },
    );
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error('[delete-account] Auth user deletion failed', deleteError.message);
    return Response.json(
      { error: 'Your account could not be deleted. Please try again.' },
      { status: 500, headers: corsHeaders },
    );
  }

  return Response.json(
    { success: true },
    { status: 200, headers: corsHeaders },
  );
});
