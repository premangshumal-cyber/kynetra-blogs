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
