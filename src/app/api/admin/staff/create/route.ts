import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error: "Staff registration is disabled."
    },
    { status: 410 }
  );
}