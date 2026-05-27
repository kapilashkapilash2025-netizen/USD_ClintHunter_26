import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

// PATCH — update follow-up task status
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { status, notes } = body as {
      status: 'in_progress' | 'done' | 'skipped';
      notes?: string;
    };

    const task = await prisma.followUpTask.findUnique({ where: { id: params.id } });
    if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 });

    const updated = await prisma.followUpTask.update({
      where: { id: params.id },
      data: {
        status,
        ...(notes && { notes }),
        ...(status === 'done' && { completedAt: new Date() }),
      },
    });

    return NextResponse.json({ task: updated });
  } catch (error) {
    console.error('PATCH /api/outreach/followups/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update task' }, { status: 500 });
  }
}
