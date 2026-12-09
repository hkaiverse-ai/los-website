/* Public workflow illustrations. No application data, requests or integrations. */
(() => {
  'use strict';
  const root=document.querySelector('[data-workflow-preview]');
  if(!root)return;
  const page=root.dataset.workflowPreview;
  const models={
    sales:{
      eyebrow:'From enquiry to an owned next action',
      roles:[
        {id:'sales',name:'Sales team',title:'A focused follow-up worklist',scope:'Assigned enquiries and quotations',rows:[['Sample technical RFQ','Specification clarification','Today','Review requirement'],['Sample maintenance request','Visit scheduling','Next working day','Arrange callback'],['Sample project quotation','Commercial response','Awaiting customer','Record next action']],message:'Keep the requirement, conversation and next follow-up together. A real workflow assigns these records to the authorised sales team.',handoff:'Technical and commercial commitments follow the agreed approval route.'},
        {id:'review',name:'Reviewer',title:'Decisions, with the right context',scope:'Technical or commercial review',rows:[['Sample component enquiry','Specification check','Pending review','Check requirements'],['Sample quotation','Price and delivery terms','Pending approval','Review offer'],['Sample exception','Alternative requested','Decision needed','Ask engineering']],message:'Review the specification, proposed offer and exception before the team makes a commitment.',handoff:'An AI draft is visibly different from an approved quotation.'},
        {id:'owner',name:'Owner',title:'See where sales work is waiting',scope:'Pipeline and exceptions',rows:[['New requirements','Assigned to a named owner','Sample stage','Review ownership'],['Open quotations','Next follow-up recorded','Sample stage','Review delayed items'],['Accepted orders','Handoff to fulfilment','Sample stage','Check readiness']],message:'Use a business view to see response delays, unresolved quotations and work awaiting another team.',handoff:'Example stages illustrate oversight; they are not measured business results.'}
      ]
    },
    inventory:{
      eyebrow:'A central view, with scoped operational access',
      roles:[
        {id:'owner',name:'Owner',title:'Three godowns. Clear stock movements.',scope:'All agreed locations',rows:[['Sample panel · Godown A','120 sheets available','Quantity view','View movements'],['Sample panel · Godown B','65 sheets available','Quantity view','View movements'],['Sample transfer','40 sent · 30 received','10 outstanding','Review exception']],message:'See stock by location, unresolved transfers and inward entries awaiting approval. Each unit of measure is kept separate.',handoff:'The displayed quantities are illustrative. Opening stock must be counted and agreed before go-live.'},
        {id:'branch',name:'Branch manager',title:'Stock visibility and owned approvals',scope:'Cross-branch view · own-branch approvals',rows:[['Sample supplier receipt','40 sheets · bill attached','Pending approval','Review receipt'],['Sample transfer request','20 sheets requested','Source approval','Check availability'],['Sample short receipt','10 sheets outstanding','Unresolved','Review discrepancy']],message:'Check the bill and material received before approving inward stock. Approval authority belongs to the assigned branch.',handoff:'A submitter cannot approve their own entry. Exceptions follow the agreed escalation route.'},
        {id:'godown',name:'Godown manager',title:'The work for your own godown',scope:'Assigned godown only',rows:[['Sample inward entry','Supplier and bill details','Submit for review','Record receipt'],['Sample customer dispatch','Material leaves godown','Direct entry','Record dispatch'],['Sample transfer receipt','30 of 40 sheets arrive','Partial receipt','Record actual receipt']],message:'Record what arrives, what leaves and what is received on a transfer. See only the stock and movements allowed for your location.',handoff:'Stock inward waits for approval. Recorded dispatch reduces stock immediately.'}
      ]
    },
    store:{
      eyebrow:'Connect product discovery to a useful handoff',
      roles:[
        {id:'customer',name:'Customer',title:'A clearer way to explain what you need',scope:'Catalogue and own enquiry',rows:[['Find a product','Specification and variant','Explore','Build material list'],['Request a quotation','Quantity and delivery area','Review details','Submit requirement'],['Receive an update','Own quotation or order','Confirmed stages','Check progress']],message:'A customer can describe the requirement without repeating the whole conversation when the sales team responds.',handoff:'Checkout is enabled only where pricing, tax, payment and delivery rules are agreed.'},
        {id:'sales',name:'Sales & fulfilment',title:'The enquiry arrives with context',scope:'Assigned customer requirements',rows:[['Sample website enquiry','Product list and quantities','New requirement','Prepare quotation'],['Sample accepted offer','Availability check','Stock readiness','Reserve material'],['Sample dispatch','Delivery plan confirmed','Fulfilment stage','Update customer']],message:'Connect the customer’s list to a salesperson, stock review and the next fulfilment step.',handoff:'An enquiry is not a confirmed order. Stock and delivery commitments require verification.'},
        {id:'owner',name:'Owner',title:'Understand the path from visit to order',scope:'Acquisition and fulfilment overview',rows:[['Enquiry sources','Website and approved channels','Source review','Assess relevance'],['Response follow-through','Assigned owner and due action','Work review','Check delays'],['Fulfilment exceptions','Shortage or delivery question','Exception review','Assign next step']],message:'See where visitors become enquiries, where follow-ups stop and where fulfilment needs attention.',handoff:'Marketing visibility alone does not guarantee orders or nationwide delivery.'}
      ]
    }
  };
  const model=models[page];if(!model)return;
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tabs=root.querySelector('[data-role-tabs]'),panel=root.querySelector('[data-role-panel]');
  tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Illustrative role views');
  function show(index,focus=false){
    tabs.innerHTML=model.roles.map((role,i)=>`<button type="button" role="tab" id="workflow-tab-${role.id}" aria-controls="workflow-panel" aria-selected="${i===index}" tabindex="${i===index?'0':'-1'}" data-role-index="${i}">${escape(role.name)}</button>`).join('');
    const role=model.roles[index];panel.setAttribute('role','tabpanel');panel.setAttribute('id','workflow-panel');panel.setAttribute('aria-labelledby','workflow-tab-'+role.id);
    panel.innerHTML=`<div class="bs-role-workspace"><div class="bs-worklist"><div class="bs-worklist-head"><div><span class="bs-workspace-kicker">${escape(role.scope)}</span><h3>${escape(role.title)}</h3></div><span class="bs-illustration-tag">Illustrative</span></div><div class="bs-work-items">${role.rows.map(([title,detail,status,action])=>`<article class="bs-work-item"><span class="bs-record-symbol" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h4"/></svg></span><div><strong>${escape(title)}</strong><p>${escape(detail)}</p></div><div class="bs-work-item-status"><span>${escape(status)}</span><small>${escape(action)}</small></div></article>`).join('')}</div></div><aside class="bs-workspace-aside"><span class="eyebrow">Why this view exists</span><p>${escape(role.message)}</p><div class="bs-handoff-note"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Zm-4 9 3 3 5-6"/></svg><p>${escape(role.handoff)}</p></div></aside></div>`;
    if(focus)tabs.querySelector('[aria-selected="true"]').focus();
  }
  tabs.addEventListener('click',event=>{const button=event.target.closest('[data-role-index]');if(button)show(Number(button.dataset.roleIndex),true)});
  tabs.addEventListener('keydown',event=>{const button=event.target.closest('[data-role-index]');if(!button)return;let index=Number(button.dataset.roleIndex);if(event.key==='ArrowRight')index=(index+1)%model.roles.length;else if(event.key==='ArrowLeft')index=(index+model.roles.length-1)%model.roles.length;else if(event.key==='Home')index=0;else if(event.key==='End')index=model.roles.length-1;else return;event.preventDefault();show(index,true)});
  show(0);
})();
