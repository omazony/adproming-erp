export const moduleTable =
  "module_profiles(uid int primary key,d json not null,foreign key(uid) references accounts(id) on delete cascade)";
