const { data, error } = await supabase.auth.admin.createUser({
  phone: '+8888888',
  password: 'YOUR_PASSWORD',
  phone_confirm: true
});
