'use client';
import {usePathname} from 'next/navigation';
import AdminNav from './admin-nav';
export default function AdminLayout({children}:{children:React.ReactNode}){
 const path=usePathname();return <>{path!=='/admin/login'&&<AdminNav active={path==='/admin/operations'?'operations':path==='/admin/finance'?'finance':'customers'}/>} {children}</>;
}
