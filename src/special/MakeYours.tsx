import {Link} from 'react-router-dom'
import {prices,type Product} from './prices'
/** Sits on the free demos only. A real gift never shows it to the person it was made for. */
export function MakeYours({to,product}:{to:string,product:Product}){
  return <Link className={"make-yours "+product} to={to}>Make yours · ₹{prices[product]}</Link>
}
