"use client";
export default function ErrorPage({reset}:{error:Error & {digest?:string};reset:()=>void}){return <main className="boot"><h1>Не удалось открыть рабочее пространство</h1><p>Ваши сохранённые данные остаются в локальной базе.</p><button className="button primary" onClick={reset}>Повторить</button></main>;}
