-- +goose Up
alter table "Review" add column report_details text;

update "Review" r set
    report_reason  = coalesce(m.code, 'other'),
    report_details = case
        when m.code is null then r.report_reason
        else nullif(substr(r.report_reason, char_length(m.label) + 3), '')
    end
from "Review" old
left join (values
    ('spam',         'Spam or fake review'),
    ('offensive',    'Offensive, abusive language'),
    ('off_topic',    'Not about my business'),
    ('private_info', 'Contains personal information'),
    ('other',        'Other')
) as m (code, label) on old.report_reason = m.label or starts_with(old.report_reason, m.label || ': ')
where r.id = old.id and old.report_reason is not null;

alter table "Review" add constraint review_report_reason_check
    check (report_reason in ('spam', 'offensive', 'off_topic', 'private_info', 'other'));

-- +goose Down
alter table "Review" drop constraint review_report_reason_check;

update "Review" set report_reason = case report_reason
        when 'spam'         then 'Spam or fake review'
        when 'offensive'    then 'Offensive, abusive language'
        when 'off_topic'    then 'Not about my business'
        when 'private_info' then 'Contains personal information'
        when 'other'        then 'Other'
    end || coalesce(': ' || report_details, '')
where report_reason is not null;

alter table "Review" drop column report_details;
