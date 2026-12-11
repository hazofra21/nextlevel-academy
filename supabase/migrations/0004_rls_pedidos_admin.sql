-- Endurece las politicas RLS de 0001-0003.
--
-- 1. pedidos y notificaciones: el cliente solo LEE las suyas. Con FOR ALL y
--    sin WITH CHECK, un usuario con sesion podia insertar o modificar sus
--    pedidos (importe, estado) desde el navegador con la anon key. Todas las
--    escrituras legitimas van por el servidor con service role.
-- 2. Las politicas de admin consultaban public.profiles desde la propia
--    politica de profiles (recursion infinita en Postgres). is_admin() se
--    ejecuta como SECURITY DEFINER y no vuelve a pasar por RLS.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1 from public.profiles
        where id = auth.uid() and rol in ('admin', 'superadmin')
    );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "pedidos_propios" on public.pedidos;
create policy "pedidos_propios" on public.pedidos
    for select using (cliente_id = auth.uid());

drop policy if exists "notificaciones_propias" on public.notificaciones;
create policy "notificaciones_propias" on public.notificaciones
    for select using (usuario_id = auth.uid());

drop policy if exists "admins_todos_perfiles" on public.profiles;
create policy "admins_todos_perfiles" on public.profiles
    for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins_programas" on public.programas;
create policy "admins_programas" on public.programas
    for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins_cursos" on public.cursos;
create policy "admins_cursos" on public.cursos
    for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins_productos" on public.productos;
create policy "admins_productos" on public.productos
    for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins_pedidos" on public.pedidos;
create policy "admins_pedidos" on public.pedidos
    for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins_configuracion" on public.configuracion;
create policy "admins_configuracion" on public.configuracion
    for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins_audit_logs" on public.audit_logs;
create policy "admins_audit_logs" on public.audit_logs
    for select using (public.is_admin());
