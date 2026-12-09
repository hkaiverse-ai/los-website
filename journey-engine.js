/* Public, deterministic examples. No records, messages or bookings leave this page. */
(function (scope) {
  'use strict';
  function initial() { return {hospital:{channel:'voice',intent:'appointment',slot:'',requests:[]},distribution:{role:'owner',stock:{kukatpally:120,miyapur:60,lbnagar:40},receipt:'none',transfer:false,enquiry:'none',dispatches:0},manufacturing:{stage:0},events:[]}; }
  function change(state,action,value) {
    const next=JSON.parse(JSON.stringify(state)),h=next.hospital,d=next.distribution;
    switch(action){
      case 'channel': if(!['voice','chat'].includes(value))throw Error('Choose a supported sample channel.');h.channel=value;break;
      case 'intent': if(!['appointment','reschedule','callback'].includes(value))throw Error('Choose a sample enquiry.');h.intent=value;h.slot='';break;
      case 'slot': if(!['Monday · 10:30','Monday · 14:00','Tuesday · 11:00'].includes(value))throw Error('Choose a sample time.');h.slot=value;break;
      case 'request': if(h.intent!=='callback'&&!h.slot)throw Error('Choose a sample time first.');if(h.requests.length>=3)throw Error('Reset this example to start again.');h.requests.unshift({id:'H-'+(104+h.requests.length),channel:h.channel,intent:h.intent,slot:h.slot||'Reception callback',status:'Reception review'});break;
      case 'review': if(!h.requests.length)throw Error('Add a sample request first.');h.requests[0].status='Reviewed · confirmation required';break;
      case 'role': if(!['owner','branch','godown'].includes(value))throw Error('Choose a sample role.');d.role=value;break;
      case 'receipt': if(d.receipt!=='none')throw Error('The example receipt is already recorded.');d.receipt='Pending approval';break;
      case 'approve': if(d.role==='godown')throw Error('A branch manager must approve stock inward.');if(d.receipt!=='Pending approval')throw Error('Record a receipt first.');d.receipt='Approved';d.stock.kukatpally+=40;break;
      case 'dispatch': if(d.stock.kukatpally<10)throw Error('Not enough sample stock.');d.stock.kukatpally-=10;d.dispatches+=10;break;
      case 'transfer': if(d.transfer)throw Error('This sample transfer is already recorded.');if(d.role==='godown')throw Error('Switch to the owner or branch view for this cross-location example.');if(d.stock.kukatpally<40)throw Error('Not enough sample stock.');d.stock.kukatpally-=40;d.stock.miyapur+=30;d.transfer=true;break;
      case 'enquiry': if(d.enquiry==='none')d.enquiry='Assigned to sales';else if(d.enquiry==='Assigned to sales')d.enquiry='Quotation prepared · review required';else throw Error('The sample quotation is ready for review.');break;
      case 'procurement': if(next.manufacturing.stage>=3)throw Error('This example is ready for a planner decision.');next.manufacturing.stage++;break;
      case 'reset':return initial();
      default:throw Error('Unknown example action.');
    }
    return next;
  }
  scope.LeanovaJourneyDemo={initial,change};
})(globalThis);
