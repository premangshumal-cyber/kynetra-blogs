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
