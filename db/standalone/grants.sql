GRANT INSERT ON users, departments, identity_codes, account_changes, mail_queue TO dat_app;
GRANT UPDATE (active,position,email,name,manager,otp_secret,otp_counter) ON users TO dat_app;
GRANT UPDATE (hash,expires_at) ON identity_codes TO dat_app;
REVOKE INSERT ON callbacks,demo_source_results,demo_messages,demo_message_routes,callback_acks,login_challenges FROM dat_app;
GRANT UPDATE (state,attempts,next_at,captured_at,envelope) ON mail_queue TO dat_app;
GRANT UPDATE (role,dept,profile_id,archived_at) ON users TO dat_app;
GRANT INSERT, UPDATE, DELETE ON role_profiles TO dat_app;
GRANT INSERT ON sop_versions TO dat_app;
