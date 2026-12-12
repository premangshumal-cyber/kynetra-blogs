// The production branch is never an authorised input for the staging-only publisher.
export function stagingRef(ref, actionRef){
 if(!['infra/performance-upgrade','integration/infra-experience'].includes(ref))throw Error('Use an authorised infrastructure staging branch');
 if(actionRef!==undefined&&ref!==actionRef)throw Error('Staging workflow ref does not match publishing ref');
 return ref;
}

// Resolve the isolated Studio from the same approved branch as the publishing source.
// Never accept a production hostname or an arbitrary URL for preview bypass credentials.
export function stagingStudioOrigin(ref){
 const approved=stagingRef(ref);
 return approved==='integration/infra-experience'
  ? 'https://kynetra-blogs-git-integration-infra-experience-premangshu.vercel.app'
  : 'https://kynetra-blogs-git-infra-performance-upgrade-premangshu.vercel.app';
}

// Cloudflare branch previews have a moving alias distinct from the project root.
// Do not read back a different branch or mistake an immutable preview for publication.
export function stagingPagesOrigin(ref,project){
 const approved=stagingRef(ref);
 const host='kynetra-infra-staging.pages.dev';
 const ownHost=value=>typeof value==='string'&&(value===host||value.endsWith('.'+host));
 if(project?.name!=='kynetra-infra-staging'||project.subdomain!==host||
    typeof project.production_branch!=='string'||!project.production_branch||
    !Array.isArray(project.domains)||project.domains.some(d=>!ownHost(d)))throw Error('Invalid isolated Pages project');
 return 'https://'+(project.production_branch===approved?host:approved.toLowerCase().replace(/[^a-z0-9]/g,'-')+'.'+host);
}

// A publication is bound to an isolated database and its content/deadline snapshot.
export function stagingSnapshot(scope){
 if(scope?.database!=='kynetra_staging'||!/^\d+$/.test(String(scope.version))||!/^\d{4}-\d{2}-\d{2}$/.test(scope.day))throw Error('Invalid isolated staging database snapshot');
 return String(scope.version)+':'+scope.day;
}

// Check provider identity inside the same read-only snapshot that feeds the build.
// An identically named database on another branch is not a staging source.
export const publisherScopeSQL=`
 SELECT current_database() AS database, current_user AS reader,
        current_setting('neon.project_id',true) AS project,
        current_setting('neon.branch_id',true) AS branch,
        current_setting('transaction_read_only') AS readonly,
        (SELECT version::text FROM content_clock WHERE singleton=1) AS version,
        ((now() AT TIME ZONE 'Asia/Kolkata')::date)::text AS day,
        (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolbypassrls OR r.rolreplication
          OR has_schema_privilege(current_user,'public','create')
          OR has_database_privilege(current_user,current_database(),'create')
          OR EXISTS(SELECT FROM pg_class c WHERE c.relnamespace='public'::regnamespace
            AND c.relkind IN ('r','p','v','m','f') AND (
              has_table_privilege(current_user,c.oid,'insert,update,delete,truncate,trigger,references')
              OR has_any_column_privilege(current_user,c.oid,'insert,update,references')))) AS writable
 FROM pg_roles r WHERE r.rolname=current_user`;

export function publisherSnapshot(row){
 if(row?.project!=='bold-snow-15844792'||row.branch!=='br-shy-lake-biuj76jy'||
    row.reader!=='kynetra_integration_reader'||row.readonly!=='on'||row.writable!==false)
  throw Error('Staging identity, read-only transaction or privilege check failed');
 return stagingSnapshot(row);
}

export function stagingMode(value){
 if(value!=='verify'&&value!=='true')throw Error('Staging publishing is disabled');
 return value==='verify'?'verify':'publish';
}
