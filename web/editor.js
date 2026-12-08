import {mathHTML} from '../lib/math.js';
import {Schema,DOMParser as PMParser,DOMSerializer} from 'prosemirror-model';
import {EditorState} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';
import {schema} from 'prosemirror-schema-basic';
import {addListNodes,wrapInList} from 'prosemirror-schema-list';
import {history,undo,redo} from 'prosemirror-history';
import {baseKeymap,toggleMark,setBlockType,wrapIn} from 'prosemirror-commands';
import {keymap} from 'prosemirror-keymap';
import {tableNodes,tableEditing,columnResizing,addRowAfter,deleteRow,addColumnAfter,deleteColumn,mergeCells,splitCell,toggleHeaderRow,deleteTable} from 'prosemirror-tables';
const style={default:null};
let nodes=addListNodes(schema.spec.nodes,'paragraph block*','block').append(tableNodes({tableGroup:'block',cellContent:'block+',cellAttributes:{style:{default:null,getFromDOM:d=>d.getAttribute('style'),setDOMAttr:(value,attrs)=>{if(value)attrs.style=value}}}}));
for(const name of ['paragraph','heading','image']){
 const base=nodes.get(name);const extra=name==='image'?{width:style,height:style}:{};
 nodes=nodes.update(name,{...base,attrs:{...base.attrs,style,...extra},parseDOM:base.parseDOM.map(rule=>({...rule,getAttrs:dom=>{
  const attrs=rule.getAttrs?rule.getAttrs(dom):rule.attrs||{};return {...attrs,style:dom.getAttribute('style'),...Object.fromEntries(Object.keys(extra).map(k=>[k,dom.getAttribute(k)]))};
 }})),toDOM:n=>{const spec=base.toDOM(n),attrs=typeof spec[1]==='object'?spec[1]:{};const attributes={...attrs,style:n.attrs.style,...Object.fromEntries(Object.keys(extra).map(k=>[k,n.attrs[k]]))};return name==='image'?['img',attributes]:[spec[0],attributes,0]}});
}
nodes=nodes.addToEnd('anchor',{inline:true,group:'inline',content:'text*',attrs:{id:{}},parseDOM:[{tag:'a[id]:not([href])',getAttrs:e=>({id:e.id})}],toDOM:n=>['a',{id:n.attrs.id},0]});
nodes=nodes.addToEnd('figure',{group:'block',content:'block+',parseDOM:[{tag:'figure'}],toDOM:()=>['figure',0]});
nodes=nodes.addToEnd('caption',{group:'block',content:'inline*',parseDOM:[{tag:'figcaption'}],toDOM:()=>['figcaption',0]});
nodes=nodes.addToEnd('equation',{inline:true,group:'inline',atom:true,attrs:{tex:{}},parseDOM:[{tag:'span[data-equation]',getAttrs:e=>({tex:e.dataset.equation.slice(0,2000)})}],toDOM:n=>['span',{'data-equation':n.attrs.tex},n.attrs.tex]});
let marks=schema.spec.marks;
for(const [name,tag]of [['underline','u'],['strike','s'],['superscript','sup'],['subscript','sub']])marks=marks.addToEnd(name,{parseDOM:[{tag}],toDOM:()=>[tag,0]});
marks=marks.addToEnd('appearance',{attrs:{style:{}},parseDOM:[{tag:'span[style]',getAttrs:d=>({style:d.getAttribute('style')})}],toDOM:m=>['span',{style:m.attrs.style},0]});
const model=new Schema({nodes,marks});
export function editor(host,onEdit,pasteFiles){
 const init=doc=>EditorState.create({schema:model,doc,plugins:[history(),keymap({'Mod-z':undo,'Mod-y':redo,'Mod-Shift-z':redo,'Mod-b':toggleMark(model.marks.strong),'Mod-i':toggleMark(model.marks.em)}),keymap(baseKeymap),columnResizing(),tableEditing()]});
 const view=new EditorView(host,{nodeViews:{equation(node){const dom=document.createElement('span');dom.contentEditable='false';dom.innerHTML=mathHTML(node.attrs.tex);return {dom}}},state:init(),attributes:{class:'article',role:'textbox','aria-label':'Article body','aria-multiline':'true'},dispatchTransaction(tr){view.updateState(view.state.apply(tr));if(tr.docChanged)onEdit()},handlePaste:(_,event)=>{if(event.clipboardData.files.length){pasteFiles([...event.clipboardData.files]);return true}return false},handleDrop:(_,event)=>{if(event.dataTransfer.files.length){pasteFiles([...event.dataTransfer.files]);return true}return false}});
 const apply=command=>{const ok=command(view.state,view.dispatch,view);view.focus();return ok};
 const tables={addRowAfter,deleteRow,addColumnAfter,deleteColumn,mergeCells,splitCell,toggleHeaderRow,deleteTable};
 function command(name,value){
  if(name==='imageAttrs'){const image=view.state.selection.node;if(image?.type!==model.nodes.image)return false;view.dispatch(view.state.tr.setNodeMarkup(view.state.selection.from,null,{...image.attrs,...value}));return true}
  if(name==='equation'){if(!value)return false;view.dispatch(view.state.tr.replaceSelectionWith(model.nodes.equation.create({tex:String(value).slice(0,2000)})));return true}
  if(name==='replace'){
   if(!value?.find)return false;
   const matches=[];view.state.doc.descendants((node,pos)=>{if(!node.isText)return;let start=0,index;while((index=node.text.indexOf(value.find,start))!==-1){matches.push(pos+index);start=index+value.find.length}});
   if(!matches.length)return false;const tr=view.state.tr;for(const pos of matches.reverse())tr.insertText(value.replace,pos,pos+value.find.length);view.dispatch(tr);return true;
  }
  if(name in tables)return apply(tables[name]);
  if(name==='undo'||name==='redo')return apply(name==='undo'?undo:redo);
  if(model.marks[name])return apply(toggleMark(model.marks[name],value));
  if(name==='heading')return apply(setBlockType(value?model.nodes.heading:model.nodes.paragraph,value?{level:value}:{}));
  if(name==='list')return apply(wrapInList(model.nodes[value]));
  if(name==='quote')return apply(wrapIn(model.nodes.blockquote));
  if(name==='codeBlock')return apply(setBlockType(model.nodes.code_block));
  if(name==='table'){const cell=()=>model.nodes.table_cell.createAndFill(),row=()=>model.nodes.table_row.create(null,[cell(),cell()]);view.dispatch(view.state.tr.replaceSelectionWith(model.nodes.table.create(null,[row(),row()])).scrollIntoView());return true}
  if(name==='clear'){const {from,to}=view.state.selection;view.dispatch(view.state.tr.removeMark(from,to));return true}
  if(name==='align'){
   const {from,to}=view.state.selection,tr=view.state.tr;
   view.state.doc.nodesBetween(from,to,(node,pos)=>{if(['paragraph','heading'].includes(node.type.name)){const styles=(node.attrs.style||'').split(';').filter(s=>s&&!s.trim().startsWith('text-align:'));styles.push('text-align:'+value);tr.setNodeMarkup(pos,null,{...node.attrs,style:styles.join(';')})}});view.dispatch(tr);return true;
  }
  return false;
 }
 return {view,command,set(html){const dom=document.createElement('div');dom.innerHTML=html||'';view.updateState(init(PMParser.fromSchema(model).parse(dom)))},html(){const div=document.createElement('div');div.append(DOMSerializer.fromSchema(model).serializeFragment(view.state.doc.content));return div.innerHTML},text:()=>view.state.doc.textContent,insertImage(src,alt){view.dispatch(view.state.tr.replaceSelectionWith(model.nodes.image.create({src,alt})))},enable(value){view.setProps({editable:()=>value})}};
}

export {mathHTML};
