import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/utils/prisma';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'all'; // all | hot | messages

    const where: Record<string, unknown> = { isArchived: false };
    if (type === 'hot') {
      where.leadClassification = { in: ['Hot USD Lead', 'Good USD Lead'] };
    }

    const leads = await prisma.lead.findMany({
      where,
      orderBy: [{ leadScore: 'desc' }],
    });

    // Generate CSV
    const headers = [
      'id', 'businessName', 'contactPerson', 'category', 'country', 'city',
      'websiteUrl', 'email', 'phone', 'whatsapp', 'instagramUrl', 'linkedinUrl',
      'source', 'leadScore', 'usdPotentialScore', 'urgencyScore', 'leadClassification',
      'recommendedService', 'estimatedBudgetMin', 'estimatedBudgetMax',
      'detectedProblems', 'status', 'notes', 'createdAt',
    ];

    const csvRows = [
      headers.join(','),
      ...leads.map((lead: (typeof leads)[number]) =>
        headers.map(h => {
          const val = (lead as Record<string, unknown>)[h];
          if (val === null || val === undefined) return '';
          const str = String(val);
          return str.includes(',') || str.includes('"') || str.includes('\n')
            ? `"${str.replace(/"/g, '""')}"`
            : str;
        }).join(',')
      ),
    ];

    const csv = csvRows.join('\n');
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="leads-${type}-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    });
  } catch (error) {
    return NextResponse.json({ error: 'Export failed' }, { status: 500 });
  }
}
