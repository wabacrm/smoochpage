import {useLocation} from 'react-router-dom'
import {RecipientPage} from '../pages/RecipientPage'
import Rooftop from './rooftop/Rooftop'
import {MakeYours} from './MakeYours'
import {newGift} from './gifts'
/** /special/sorry: the free demo, or somebody's own rooftop when the link carries one. */
export default function RoofRoute(){
  return useLocation().hash?<RecipientPage forcedTemplate="sorry"/>:<><Rooftop data={newGift('sorry')}/><MakeYours to="/special/create/sorry" product="maan-jao-rooftop"/></>
}
