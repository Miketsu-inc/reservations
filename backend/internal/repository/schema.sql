create extension if not exists postgis;

create table if not exists "User" (
    id                       uuid            primary key default uuidv7(),
    first_name               text            not null check (char_length(first_name) <= 100),
    last_name                text            not null check (char_length(last_name) <= 100),
    email                    text            not null check (char_length(email) <= 254 and email = lower(email)),
    email_verified_at        timestamptz,
    phone_number             text            check (phone_number ~ '^\+[1-9][0-9]{1,14}$'),
    password_hash            text,
    jwt_refresh_version      integer         not null default 0 check (jwt_refresh_version >= 0),
    language                 text            not null check (char_length(language) <= 10),
    auth_provider            text            check (auth_provider in ('facebook', 'google')),
    provider_id              text,
    avatar_image_id          uuid,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_user_email unique (email),
    constraint user_auth_provider_complete check ((auth_provider is null) = (provider_id is null)),
    constraint user_has_login_method check (password_hash is not null or auth_provider is not null)
);

create unique index if not exists unique_user_oauth_identity on "User" (auth_provider, provider_id)
where auth_provider is not null and provider_id is not null;

create table if not exists "Merchant" (
    id                       uuid            primary key default uuidv7(),
    name                     text            not null check (char_length(name) <= 100),
    url_name                 text            unique not null check (char_length(url_name) between 4 and 50 and url_name ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    contact_email            text            not null check (char_length(contact_email) <= 254 and contact_email = lower(contact_email)),
    introduction             text            not null default '' check (char_length(introduction) <= 200),
    announcement             text            not null default '' check (char_length(announcement) <= 200),
    about_us                 text            not null default '' check (char_length(about_us) <= 1000),
    payment_info             text            not null default '' check (char_length(payment_info) <= 500),
    cancel_deadline          integer         not null default 0 check (cancel_deadline between 0 and 4320),
    booking_window_min       integer         not null default 0 check (booking_window_min between 0 and 20160),
    booking_window_max       integer         not null default 5 check (booking_window_max between 1 and 12), --  in months
    buffer_time              integer         not null default 0 check (buffer_time between 0 and 30),
    approval_policy          text            default 'auto' check (approval_policy in ('auto', 'manual', 'manual_for_new')) not null,
    timezone                 text            not null,
    currency_code            text            not null check (currency_code ~ '^[A-Z]{3}$'),
    subscription_tier        text            default 'free' check (subscription_tier in ('free', 'pro', 'enterprise')) not null,
    is_listed                boolean         not null default true,
    logo_image_id            uuid,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now()
);

create table if not exists "Location" (
    id                       bigint          generated always as identity primary key,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    name                     text            not null default 'Main location' check (char_length(name) <= 100 and btrim(name) <> ''),
    sequence                 integer         not null default 1 check (sequence >= 1),
    country                  text            check (char_length(country) <= 500),
    country_code             text            check (country_code ~ '^[A-Z]{2}$'),
    region                   text            check (char_length(region) <= 500),
    city                     text            check (char_length(city) <= 500),
    postal_code              text            check (char_length(postal_code) <= 500),
    address                  text            check (char_length(address) <= 500),
    geo_point                geography(Point) not null,
    geocoding_provider       text            check (geocoding_provider in ('mapbox')),
    provider_place_id        text,
    formatted_location       text            not null check (char_length(formatted_location) <= 500 and btrim(formatted_location) <> ''),
    contact_email            text            check (char_length(contact_email) <= 254 and contact_email = lower(contact_email)),
    phone_number             text            check (phone_number ~ '^\+[1-9][0-9]{1,14}$'),
    parking_info             text            not null default '' check (char_length(parking_info) <= 500),
    arrival_info             text            not null default '' check (char_length(arrival_info) <= 500),
    is_active                boolean         not null default true,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint location_geocoding_provider_complete check (
        (geocoding_provider is null) = (provider_place_id is null)
    ),
    constraint unique_location_merchant_id unique (merchant_id, id),
    constraint unique_location_name unique (merchant_id, name)
);

create table if not exists "Employee" (
    id                       bigint          generated always as identity primary key,
    user_id                  uuid            references "User" (id) on delete set null,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    role                     text            default 'staff' check (role in ('owner', 'admin', 'staff')) not null,
    first_name               text            check (char_length(first_name) <= 100 and btrim(first_name) <> ''),
    last_name                text            check (char_length(last_name) <= 100 and btrim(last_name) <> ''),
    email                    text            check (char_length(email) <= 254 and email = lower(email)),
    phone_number             text            check (phone_number ~ '^\+[1-9][0-9]{1,14}$'),
    is_active                boolean         not null default true,
    avatar_image_id          uuid,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_merchant_user_employee unique (merchant_id, user_id),
    constraint unique_employee_merchant_id unique (merchant_id, id),
    constraint employee_has_name check (user_id is not null or (first_name is not null and last_name is not null)),
    constraint employee_owner_active check (role <> 'owner' or is_active)
);

create unique index if not exists unique_merchant_owner on "Employee" (merchant_id) where role = 'owner';

create table if not exists "EmployeeInvitation" (
    id                       bigint          generated always as identity primary key,
    status                   text            check (status in ('pending', 'accepted', 'revoked', 'declined', 'expired')) not null,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    email                    text            not null check (char_length(email) <= 254 and email = lower(email)),
    role                     text            check (role in ('admin', 'staff')) not null,
    token_hash               text            unique not null check (token_hash ~ '^[0-9a-f]{64}$'),
    invited_by               bigint,
    invited_at               timestamptz     not null,
    expires_at               timestamptz     not null,
    accepted_at              timestamptz,
    revoked_at               timestamptz,
    declined_at              timestamptz,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_merchant_invitation_email unique (merchant_id, email),
    constraint employee_invitation_invited_by_fk foreign key (merchant_id, invited_by) references "Employee" (merchant_id, id) on delete set null (invited_by),
    constraint employee_invitation_expiry check (invited_at < expires_at),
    constraint employee_invitation_status_timestamp check (
        (status <> 'accepted' or accepted_at is not null) and
        (status <> 'revoked' or revoked_at is not null) and
        (status <> 'declined' or declined_at is not null)
    )
);

create table if not exists "ServiceCategory" (
    id                       bigint          generated always as identity primary key,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    location_id              bigint,
    name                     text            not null check (char_length(name) <= 50),
    sequence                 integer         not null default 1 check (sequence >= 1),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_service_category_merchant_id unique (merchant_id, id),
    constraint unique_service_category_name unique (merchant_id, name),
    constraint service_category_location_fk foreign key (merchant_id, location_id) references "Location" (merchant_id, id) on delete cascade
);

create table if not exists "Service" (
    id                       bigint          generated always as identity primary key,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    category_id              bigint,
    booking_type             text            check (booking_type in ('appointment', 'event', 'class')) not null,
    name                     text            not null check (char_length(name) <= 100),
    description              text            check (char_length(description) <= 1000),
    color                    text            not null check (color ~ '^#[0-9a-fA-F]{6}$'),
    duration                 integer         not null check (duration > 0),
    price_per_person         numeric         check (price_per_person >= 0),
    price_type               text            default 'fixed' check (price_type in ('fixed', 'free', 'from')) not null,
    is_active                boolean         not null default true,
    sequence                 integer         not null default 1 check (sequence >= 1),
    min_participants         integer         not null,
    max_participants         integer         not null,
    cancel_deadline          integer         check (cancel_deadline between 0 and 4320),
    booking_window_min       integer         check (booking_window_min between 0 and 20160),
    booking_window_max       integer         check (booking_window_max between 1 and 12),
    buffer_time              integer         check (buffer_time between 0 and 30),
    approval_policy          text            check (approval_policy in ('auto', 'manual', 'manual_for_new')),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint service_participants check (min_participants >= 1 and min_participants <= max_participants),
    constraint service_appointment_single_participant check (booking_type <> 'appointment' or (min_participants = 1 and max_participants = 1)),
    constraint service_price_matches_type check (
        case price_type when 'free' then coalesce(price_per_person, 0) = 0 else price_per_person is not null end
    ),
    constraint unique_service_merchant_id unique (merchant_id, id),
    constraint service_category_fk foreign key (merchant_id, category_id) references "ServiceCategory" (merchant_id, id) on delete set null (category_id)
);

create table if not exists "EmployeeService" (
    merchant_id              uuid            not null,
    employee_id              bigint          not null,
    service_id               bigint          not null,
    duration                 integer         check (duration > 0),
    price_per_person         numeric         check (price_per_person >= 0),
    price_type               text            check (price_type in ('fixed', 'free', 'from')),
    min_participants         integer         check (min_participants >= 1),
    max_participants         integer         check (max_participants >= 1),
    buffer_time              integer         check (buffer_time between 0 and 30),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    primary key (employee_id, service_id),
    constraint employee_service_participants check (min_participants <= max_participants),
    constraint employee_service_free_has_no_price check (price_type <> 'free' or coalesce(price_per_person, 0) = 0),
    constraint employee_service_employee_fk foreign key (merchant_id, employee_id) references "Employee" (merchant_id, id) on delete cascade,
    constraint employee_service_service_fk foreign key (merchant_id, service_id) references "Service" (merchant_id, id) on delete cascade
);

create table if not exists "ServicePhase" (
    id                       bigint          generated always as identity primary key,
    service_id               bigint          references "Service" (id) on delete cascade not null,
    name                     text            not null check (char_length(name) <= 50),
    sequence                 integer         not null check (sequence >= 1),
    duration                 integer         not null check (duration between 1 and 1440),
    phase_type               text            check (phase_type in ('active', 'wait')) not null,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_service_phase_id_service unique (id, service_id),
    constraint unique_service_phase_sequence unique (service_id, sequence) deferrable initially deferred
);

create table if not exists "EmployeeServicePhase" (
    employee_id              bigint          not null,
    service_id               bigint          not null,
    service_phase_id         bigint          not null,
    duration                 integer         not null check (duration between 1 and 1440),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint employee_service_phase_employee_service_fk foreign key (employee_id, service_id) references "EmployeeService" (employee_id, service_id) on delete cascade,
    constraint employee_service_phase_service_phase_fk foreign key (service_phase_id, service_id) references "ServicePhase" (id, service_id) on delete cascade,
    primary key (employee_id, service_phase_id)
);

create table if not exists "Customer" (
    id                       uuid            primary key default uuidv7(),
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    user_id                  uuid            references "User" (id) on delete set null,
    first_name               text            check (char_length(first_name) <= 100 and btrim(first_name) <> ''),
    last_name                text            check (char_length(last_name) <= 100 and btrim(last_name) <> ''),
    email                    text            check (char_length(email) <= 254 and email = lower(email)),
    phone_number             text            check (phone_number ~ '^\+[1-9][0-9]{1,14}$'),
    birthday                 date,
    note                     text            check (char_length(note) <= 300),
    is_blacklisted           boolean         default false not null,
    blacklist_reason         text            check (char_length(blacklist_reason) <= 300),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_merchant_user unique (merchant_id, user_id),
    constraint customer_has_name check (user_id is not null or (first_name is not null and last_name is not null)),
    constraint customer_blacklist_reason check (is_blacklisted or blacklist_reason is null),
    constraint unique_customer_merchant_id unique (merchant_id, id)
);

-- TODO: add an employee_name snapshot so the series keeps the employee after it is deleted
create table if not exists "BookingSeries" (
    id                       bigint          generated always as identity primary key,
    booking_type             text            check (booking_type in ('appointment', 'event', 'class')) not null,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    employee_id              bigint,
    service_id               bigint,
    location_id              bigint          not null,
    rrule                    text            not null check (rrule <> ''),
    dstart                   timestamptz     not null,
    timezone                 text            not null,
    is_active                boolean         not null default true,
    generated_until          timestamptz,
    service_name             text            not null,
    price_per_person         numeric         not null check (price_per_person >= 0),
    total_price              numeric         not null check (total_price >= 0),
    currency_code            text            not null check (currency_code ~ '^[A-Z]{3}$'),
    price_type               text            default 'fixed' check (price_type in ('fixed', 'free', 'from')) not null,
    formatted_location       text            not null,
    min_participants         integer         not null,
    max_participants         integer         not null,
    current_participants     integer         not null,
    version                  integer         default 1 not null check (version >= 1),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint booking_series_participants check (
        min_participants >= 1 and min_participants <= max_participants
        and current_participants between 0 and max_participants
    ),
    constraint booking_series_appointment_single_participant check (booking_type <> 'appointment' or (min_participants = 1 and max_participants = 1)),
    constraint booking_series_free_has_no_price check (price_type <> 'free' or (price_per_person = 0 and total_price = 0)),
    constraint unique_booking_series_merchant_id unique (merchant_id, id),
    constraint booking_series_employee_fk foreign key (merchant_id, employee_id) references "Employee" (merchant_id, id) on delete set null (employee_id),
    constraint booking_series_service_fk foreign key (merchant_id, service_id) references "Service" (merchant_id, id) on delete set null (service_id),
    constraint booking_series_location_fk foreign key (merchant_id, location_id) references "Location" (merchant_id, id)
);

create table if not exists "BookingSeriesParticipant" (
    id                       bigint          generated always as identity primary key,
    merchant_id              uuid            not null,
    booking_series_id        bigint          not null,
    customer_id              uuid,
    is_active                boolean         not null default true,
    dropped_out_at           timestamptz,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_booking_series_participant unique (booking_series_id, customer_id),
    constraint booking_series_participant_dropped_out check (is_active = (dropped_out_at is null)),
    constraint booking_series_participant_series_fk foreign key (merchant_id, booking_series_id) references "BookingSeries" (merchant_id, id) on delete cascade,
    constraint booking_series_participant_customer_fk foreign key (merchant_id, customer_id) references "Customer" (merchant_id, id) on delete cascade
);

create table if not exists "BookingSeriesPhase" (
    id                       bigint          generated always as identity primary key,
    booking_series_id        bigint          references "BookingSeries" (id) on delete cascade not null,
    service_phase_id         bigint          references "ServicePhase" (id) on delete set null,
    name                     text            not null,
    sequence                 integer         not null check (sequence >= 1),
    duration                 integer         not null check (duration > 0),
    phase_type               text            check (phase_type in ('active', 'wait')) not null,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_booking_series_phase_sequence unique (booking_series_id, sequence)
);

-- TODO: add an employee_name snapshot so past bookings keep the employee after it is deleted
create table if not exists "Booking" (
    id                       bigint          generated always as identity primary key,
    status                   text            default 'booked' check (status in ('booked', 'confirmed', 'completed', 'cancelled', 'no-show')) not null,
    booking_type             text            check (booking_type in ('appointment', 'event', 'class')) not null,
    is_recurring             boolean         not null default false,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    employee_id              bigint,
    service_id               bigint,
    location_id              bigint          not null,
    booking_series_id        bigint,
    series_original_date     timestamptz,
    from_date                timestamptz     not null,
    to_date                  timestamptz     not null,
    service_name             text            not null,
    price_per_person         numeric         not null check (price_per_person >= 0),
    total_price              numeric         not null check (total_price >= 0),
    currency_code            text            not null check (currency_code ~ '^[A-Z]{3}$'),
    price_type               text            default 'fixed' check (price_type in ('fixed', 'free', 'from')) not null,
    formatted_location       text            not null,
    merchant_note            text            check (char_length(merchant_note) <= 300),
    min_participants         integer         not null,
    max_participants         integer         not null,
    current_participants     integer         not null,
    cancelled_by_merchant_at timestamptz,
    cancellation_reason      text            check (char_length(cancellation_reason) <= 300),
    occurrence_index         integer         check (occurrence_index >= 0),
    series_version           integer         check (series_version >= 1),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_booking_series_occurrence unique (booking_series_id, occurrence_index),
    constraint booking_date_range check (from_date < to_date),
    constraint booking_participants check (
        min_participants >= 1 and min_participants <= max_participants
        and current_participants between 0 and max_participants
    ),
    constraint booking_appointment_single_participant check (booking_type <> 'appointment' or (min_participants = 1 and max_participants = 1)),
    constraint booking_free_has_no_price check (price_type <> 'free' or (price_per_person = 0 and total_price = 0)),
    constraint booking_merchant_cancellation check (
        (cancelled_by_merchant_at is null or status = 'cancelled')
        and (cancellation_reason is null or cancelled_by_merchant_at is not null)
    ),
    constraint booking_series_complete check (
        is_recurring = (booking_series_id is not null)
        and num_nulls(booking_series_id, series_original_date, occurrence_index, series_version) in (0, 4)
    ),
    constraint unique_booking_merchant_id unique (merchant_id, id),
    constraint booking_employee_fk foreign key (merchant_id, employee_id) references "Employee" (merchant_id, id) on delete set null (employee_id),
    constraint booking_service_fk foreign key (merchant_id, service_id) references "Service" (merchant_id, id) on delete set null (service_id),
    constraint booking_location_fk foreign key (merchant_id, location_id) references "Location" (merchant_id, id),
    constraint booking_series_fk foreign key (merchant_id, booking_series_id) references "BookingSeries" (merchant_id, id)
);

create table if not exists "BookingPhase" (
    id                       bigint          generated always as identity primary key,
    booking_id               bigint          references "Booking" (id) on delete cascade not null,
    service_phase_id         bigint          references "ServicePhase" (id) on delete set null,
    from_date                timestamptz     not null,
    to_date                  timestamptz     not null,
    phase_type               text            check (phase_type in ('active', 'wait')) not null,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint booking_phase_date_range check (from_date < to_date)
);

create table if not exists "BookingParticipant" (
    id                       bigint          generated always as identity primary key,
    merchant_id              uuid            not null,
    status                   text            default 'booked' check (status in ('booked', 'confirmed', 'completed', 'cancelled', 'no-show')) not null,
    booking_id               bigint          not null,
    customer_id              uuid,
    customer_note            text            check (char_length(customer_note) <= 300),
    cancelled_at             timestamptz,
    cancellation_reason      text            check (char_length(cancellation_reason) <= 300),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_booking_participant unique (booking_id, customer_id),
    constraint booking_participant_cancellation check (
        (status = 'cancelled') = (cancelled_at is not null)
        and (cancellation_reason is null or status = 'cancelled')
    ),
    constraint booking_participant_booking_fk foreign key (merchant_id, booking_id) references "Booking" (merchant_id, id) on delete cascade,
    constraint booking_participant_customer_fk foreign key (merchant_id, customer_id) references "Customer" (merchant_id, id) on delete cascade
);

create table if not exists "EmployeePreferences" (
    employee_id              bigint          primary key references "Employee" (id) on delete cascade,
    first_day_of_week        text            default 'Monday' check (first_day_of_week in ('Monday', 'Sunday')) not null,
    time_format              text            default '24-hour' check (time_format in ('12-hour', '24-hour')) not null,
    calendar_view            text            default 'week' check (calendar_view in ('day', '2day', 'week')) not null,
    time_frequency           time(0)         default '00:15' not null check (time_frequency in ('00:10', '00:15', '00:30')),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now()
);

create table if not exists "Product" (
    id                       bigint          generated always as identity primary key,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    name                     text            not null check (char_length(name) <= 50),
    description              text            not null default '',
    price                    numeric         check (price >= 0),
    unit                     text            check (unit in ('ml', 'g', 'pcs')) not null,
    max_amount               bigint          not null check (max_amount >= 0),
    current_amount           bigint          not null check (current_amount >= 0),
    deleted_on               timestamptz,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_product_merchant_id unique (merchant_id, id)
);

create table if not exists "ServiceProduct" (
    merchant_id              uuid            not null,
    service_id               bigint          not null,
    product_id               bigint          not null,
    amount_used              bigint          not null check (amount_used >= 0),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    primary key (service_id, product_id),
    constraint service_product_service_fk foreign key (merchant_id, service_id) references "Service" (merchant_id, id) on delete cascade,
    constraint service_product_product_fk foreign key (merchant_id, product_id) references "Product" (merchant_id, id)
);

create table if not exists "BusinessHours" (
    id                       bigint          generated always as identity primary key,
    location_id              bigint          references "Location" (id) on delete cascade not null,
    day_of_week              smallint        check (day_of_week between 0 and 6) not null,
    start_time               time(0)         not null,
    end_time                 time(0)         not null,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_business_hours unique (location_id, day_of_week, start_time, end_time),
    constraint business_hours_range check (start_time < end_time)
);

create table if not exists "BlockedTimeType" (
    id                       bigint          generated always as identity primary key,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    name                     text            not null check (char_length(name) <= 50),
    duration                 integer         not null check (duration between 1 and 1440),
    icon                     text            not null default '' check (char_length(icon) <= 10),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_blocked_time_type_merchant_id unique (merchant_id, id),
    constraint unique_blocked_time_type_name unique (merchant_id, name)
);

create table if not exists "BlockedTime" (
    id                       bigint          generated always as identity primary key,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    blocked_time_type_id     bigint,
    name                     text            not null check (char_length(name) <= 50),
    from_date                timestamptz,
    to_date                  timestamptz,
    blocked_day              date,
    is_all_day               boolean         not null,
    source                   text            not null default 'internal' check (source in ('internal', 'google')),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint blocked_time_value_shape check (
        (is_all_day and blocked_day is not null and from_date is null and to_date is null)
        or
        (not is_all_day and blocked_day is null and from_date is not null and to_date is not null
            and from_date < to_date and to_date - from_date <= interval '24 hours')
    ),
    constraint unique_blocked_time_merchant_id unique (merchant_id, id),
    constraint blocked_time_type_fk foreign key (merchant_id, blocked_time_type_id) references "BlockedTimeType" (merchant_id, id) on delete set null (blocked_time_type_id)
);

create table if not exists "EmployeeBlockedTime" (
    merchant_id              uuid            not null,
    employee_id              bigint          not null,
    blocked_time_id          bigint          not null,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    primary key (employee_id, blocked_time_id),
    constraint employee_blocked_time_employee_fk foreign key (merchant_id, employee_id) references "Employee" (merchant_id, id) on delete cascade,
    constraint employee_blocked_time_blocked_time_fk foreign key (merchant_id, blocked_time_id) references "BlockedTime" (merchant_id, id) on delete cascade
);

create table if not exists "ExternalCalendar" (
    id                       bigint          generated always as identity primary key,
    employee_id              bigint          unique references "Employee" (id) on delete cascade not null,
    calendar_id              text            not null,
    access_token             text            not null,
    refresh_token            text            not null,
    token_expires_at         timestamptz     not null,
    sync_token               text,
    channel_id               text            unique,
    resource_id              text,
    channel_expires_at       timestamptz,
    timezone                 text            not null,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint external_calendar_channel_complete check (num_nulls(channel_id, resource_id, channel_expires_at) in (0, 3))
);

create table if not exists "ExternalCalendarEvent" (
    id                       bigint          generated always as identity primary key,
    external_calendar_id     bigint          references "ExternalCalendar" (id) on delete cascade not null,
    external_event_id        text            not null,
    etag                     text            not null,
    status                   text            not null,
    title                    text            not null,
    description              text            not null,
    from_date                timestamptz     not null,
    to_date                  timestamptz     not null,
    is_all_day               boolean         not null,
    internal_id              bigint,
    internal_type            text            check (internal_type in ('booking', 'blocked_time')),
    is_blocking              boolean         not null,
    source                   text            check (source in ('internal', 'google')) not null,
    last_synced_at           timestamptz     not null default now(),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_external_calendar_event unique (external_calendar_id, external_event_id),
    constraint unique_external_calendar_event_internal unique (external_calendar_id, internal_type, internal_id),
    constraint external_calendar_event_date_range check (from_date <= to_date),
    constraint external_calendar_event_internal_complete check ((internal_id is null) = (internal_type is null)),
    constraint external_calendar_event_internal_linked check (source = 'google' or internal_id is not null)
);

create table if not exists "Favorite" (
    user_id                  uuid            references "User" (id) on delete cascade not null,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    location_id              bigint          not null,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    primary key (user_id, location_id),
    constraint favorite_location_fk foreign key (merchant_id, location_id) references "Location" (merchant_id, id) on delete cascade
);

create table if not exists "Image" (
    id                       uuid            primary key default uuidv7(),
    purpose                  text            check (purpose in ('user_avatar', 'employee_avatar', 'merchant_logo', 'location_image')) not null,
    status                   text            check (status in ('pending', 'processing', 'ready', 'failed')) not null,
    user_id                  uuid            references "User" (id) on delete set null,
    merchant_id              uuid            references "Merchant" (id) on delete set null,
    employee_id              bigint,
    location_id              bigint,
    byte_size                bigint          not null check (byte_size between 1 and 10485760),
    width                    integer         check (width > 0),
    height                   integer         check (height > 0),
    created_by               uuid            references "User" (id) on delete set null,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint image_target_matches_purpose check (
        case purpose
            when 'user_avatar' then merchant_id is null and employee_id is null and location_id is null
            when 'employee_avatar' then user_id is null and location_id is null
            when 'merchant_logo' then user_id is null and employee_id is null and location_id is null
            when 'location_image' then user_id is null and employee_id is null
        end
    ),
    constraint image_ready_has_dimensions check (status <> 'ready' or (width is not null and height is not null)),
    constraint unique_image_location unique (id, location_id),
    constraint image_employee_fk foreign key (merchant_id, employee_id) references "Employee" (merchant_id, id) on delete set null (employee_id),
    constraint image_location_fk foreign key (merchant_id, location_id) references "Location" (merchant_id, id) on delete set null (location_id)
);

create table if not exists "LocationImage" (
    image_id                 uuid            primary key references "Image" (id) on delete cascade,
    location_id              bigint          references "Location" (id) on delete cascade not null,
    sequence                 integer         not null default 1 check (sequence >= 1),
    alt_text                 text            not null default '',
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint unique_location_image_sequence unique (location_id, sequence) deferrable initially deferred,
    constraint location_image_alt_text_length check (char_length(alt_text) <= 150),
    constraint location_image_image_location_fk foreign key (image_id, location_id) references "Image" (id, location_id)
);

-- added after "Image" is created because of the circular references
alter table "User" add constraint user_avatar_image_fk foreign key (avatar_image_id) references "Image" (id) on delete set null;
alter table "Merchant" add constraint merchant_logo_image_fk foreign key (logo_image_id) references "Image" (id) on delete set null;
alter table "Employee" add constraint employee_avatar_image_fk foreign key (avatar_image_id) references "Image" (id) on delete set null;

create table if not exists "Review" (
    id                       bigint          generated always as identity primary key,
    booking_id               bigint,
    user_id                  uuid            references "User" (id) on delete cascade not null,
    merchant_id              uuid            references "Merchant" (id) on delete cascade not null,
    location_id              bigint          not null,
    employee_id              bigint,
    service_id               bigint,
    service_name             text            not null,
    rating                   smallint        check (rating between 1 and 5) not null,
    comment                  text            check (char_length(comment) <= 300),
    status                   text            not null default 'published' check (status in ('published', 'reported', 'removed')),
    report_reason            text,
    moderated_at             timestamptz,
    edited_at                timestamptz,
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint review_removed_has_moderated_at check (status <> 'removed' or moderated_at is not null),
    constraint review_reported_has_reason check (status <> 'reported' or report_reason is not null),
    constraint unique_review_merchant_id unique (merchant_id, id),
    constraint review_booking_fk foreign key (merchant_id, booking_id) references "Booking" (merchant_id, id) on delete set null (booking_id),
    constraint review_location_fk foreign key (merchant_id, location_id) references "Location" (merchant_id, id) on delete cascade,
    constraint review_employee_fk foreign key (merchant_id, employee_id) references "Employee" (merchant_id, id) on delete set null (employee_id),
    constraint review_service_fk foreign key (merchant_id, service_id) references "Service" (merchant_id, id) on delete set null (service_id)
);

create unique index if not exists unique_review on "Review"
    (user_id, merchant_id, location_id, employee_id, service_id)
    where status <> 'removed';

create table if not exists "ReviewReply" (
    review_id                bigint          primary key,
    merchant_id              uuid            not null,
    employee_id              bigint,
    comment                  text            not null check (char_length(comment) between 1 and 300),
    created_at               timestamptz     not null default now(),
    updated_at               timestamptz     not null default now(),

    constraint review_reply_review_fk foreign key (merchant_id, review_id) references "Review" (merchant_id, id) on delete cascade,
    constraint review_reply_employee_fk foreign key (merchant_id, employee_id) references "Employee" (merchant_id, id) on delete set null (employee_id)
);
