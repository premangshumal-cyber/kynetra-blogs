export const pages={
 about:['About Kynetra Academic & Careers','Kynetra Academic & Careers publishes PhD admissions, research projects and government recruitment notices across India, alongside educational articles. Follow each official notice for eligibility, application dates and instructions.'],
 contact:['Contact','The editorial desk can publish its contact details here.'],
 privacy:['Privacy policy','Describe the information collected through publishing, reader interactions, optional analytics and any linked services. Identify the contact for questions and deletion requests.'],
 terms:['Terms and conditions','Describe the intended use of the journal, attribution and reuse terms, third-party links and the contact for questions.'],
 advertising:['Advertisement enquiries','Provide the contact for enquiries, accepted formats, sponsored-content labelling and editorial independence.'],
 'editorial-policy':['Editorial policy','Describe the review process, attribution practices, corrections and how readers can report an error.'],
 disclaimer:['Disclaimer','Explain the scope and intended audience of the publication and any subject-specific limitations.'],
 accessibility:['Accessibility','Use the skip link to move to the article. The reading view supports keyboard navigation, browser zoom, colour themes and printing.']
};
export const publicDefaults=new Set(['about','accessibility']);
export const validPage=key=>Object.hasOwn(pages,key);
export async function policyPage(q,key){
 if(!validPage(key))return null;
 const {rows:[r]}=await q('SELECT live FROM editorial_pages WHERE slug=$1',[key]);
 return r?.live||(publicDefaults.has(key)?{title:pages[key][0],body:pages[key][1]}:null);
}

