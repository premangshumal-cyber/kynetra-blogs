// The production branch is never an authorised input for the staging-only publisher.
export function stagingRef(ref, actionRef){
 if(!['infra/performance-upgrade','integration/infra-experience'].includes(ref))throw Error('Use an authorised infrastructure staging branch');
 if(actionRef!==undefined&&ref!==actionRef)throw Error('Staging workflow ref does not match publishing ref');
 return ref;
}
