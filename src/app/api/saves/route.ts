import { NextResponse } from 'next/server';

// 旧版本把存档写在这里的一份“全局共享文件”（不区分用户）。
// 现已改为账号云存档（city_saves 表 + RLS 按账号隔离），此接口停用，
// 避免任何未登录请求继续读取或覆盖所有人的存档。
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function gone() {
  return NextResponse.json(
    { error: '该存档接口已停用，请使用账号登录后的云存档。' },
    { status: 410, headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function GET() {
  return gone();
}

export async function PUT() {
  return gone();
}

export async function DELETE() {
  return gone();
}
