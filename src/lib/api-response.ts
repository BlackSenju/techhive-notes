import { NextResponse } from 'next/server';

export function apiSuccess<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ success: true, data, error: null }, { status });
}

export function apiError(message: string, status = 400): NextResponse {
  return NextResponse.json({ success: false, data: null, error: message }, { status });
}

export function apiPaginated<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
): NextResponse {
  return NextResponse.json({
    success: true,
    data,
    error: null,
    meta: { total, page, limit, pages: Math.ceil(total / limit) },
  });
}
