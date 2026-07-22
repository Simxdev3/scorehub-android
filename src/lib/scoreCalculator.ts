export type CalcMethod = 'method1' | 'method2' | 'method3';

export interface AssessmentDefinition {
  key: string;
  label: string;
  max_marks: number;
  weight?: number;
}

export interface GradingRowPrimary {
  min: number;
  comment: string;
}

export interface GradingRowSecondary {
  min: number;
  points: number;
  comment: string;
}

export interface SchoolConfig {
  school_name: string;
  logo: string | null;
  school_stamp?: string | null;
  report_format: number;
  custom_report_format_id?: number | null;
  custom_format_json?: any;
  report_title?: string;
  assessments: AssessmentDefinition[];
  grading_primary: GradingRowPrimary[];
  grading_secondary: GradingRowSecondary[];
  best_n: number;
  total_method: 'sum_all' | 'best_n_subjects';
  secondary_calc_method: CalcMethod;
  country?: string;
  city?: string;
  address?: string;
  school_type?: 'primary' | 'secondary' | 'combined';
}

export function showsTotalScoreColumn(method: CalcMethod): boolean {
  return method === 'method2' || method === 'method3';
}

export function getDisplayScores(
  scores: Record<string, number | string | null>,
  calcMethod: CalcMethod,
  assessments: AssessmentDefinition[]
): Record<string, number | string> {
  const getRaw = (key: string): number | string => {
    const val = scores[key];
    return val !== null && val !== undefined ? val : 0;
  };
  const getNum = (key: string): number => {
    const val = scores[key];
    if (typeof val === 'string' && val.toUpperCase() === 'X') return 0;
    return val !== null && val !== undefined ? Number(val) : 0;
  };
  const result: Record<string, number | string> = {};

  if (calcMethod === 'method2') {
    const hasCustomWeights = assessments.some((a) => a.weight !== undefined);

    if (hasCustomWeights) {
      assessments.forEach((a) => {
        const raw = getRaw(a.key);
        if (typeof raw === 'string' && raw.toUpperCase() === 'X') {
          result[a.key] = 'X';
        } else {
          result[a.key] = getNum(a.key) * ((a.weight ?? 0) / 100);
        }
      });
    } else {
      const lastIdx = assessments.length - 1;
      const secondLastIdx = assessments.length - 2;
      assessments.forEach((a, i) => {
        const raw = getRaw(a.key);
        if (typeof raw === 'string' && raw.toUpperCase() === 'X') {
          result[a.key] = 'X';
        } else if (i === secondLastIdx && assessments.length >= 2) {
          result[a.key] = getNum(a.key) * 0.25;
        } else if (i === lastIdx) {
          result[a.key] = getNum(a.key) * 0.75;
        } else {
          result[a.key] = getRaw(a.key);
        }
      });
    }
  } else {
    assessments.forEach((a) => {
      result[a.key] = getRaw(a.key);
    });
  }

  return result;
}

export function getDisplayTotal(
  scores: Record<string, number | string | null>,
  calcMethod: CalcMethod,
  assessments: AssessmentDefinition[]
): number {
  const get = (key: string): number => {
    const val = scores[key];
    if (typeof val === 'string' && val.toUpperCase() === 'X') return 0;
    return val !== null && val !== undefined ? Number(val) : 0;
  };

  if (calcMethod === 'method2') {
    const hasCustomWeights = assessments.some((a) => a.weight !== undefined);
    if (hasCustomWeights) {
      return assessments.reduce((sum, a) => sum + get(a.key) * ((a.weight ?? 0) / 100), 0);
    }

    const last = assessments[assessments.length - 1];
    const secondLast = assessments.length >= 2 ? assessments[assessments.length - 2] : null;
    return (secondLast ? get(secondLast.key) * 0.25 : 0) + get(last?.key) * 0.75;
  }

  if (calcMethod === 'method3') {
    const totalEarned = assessments.reduce((sum, a) => sum + get(a.key), 0);
    const totalPossible = assessments.reduce((sum, a) => sum + (a.max_marks ?? 100), 0);
    return totalPossible > 0 ? (totalEarned / totalPossible) * 100 : 0;
  }

  const last = assessments[assessments.length - 1];
  return get(last?.key);
}

export function calculateSubjectScore(
  scores: Record<string, number | string | null>,
  calcMethod: CalcMethod,
  assessments: AssessmentDefinition[]
): number {
  const get = (key: string): number => {
    const val = scores[key];
    if (typeof val === 'string' && val.toUpperCase() === 'X') return 0;
    return val !== null && val !== undefined ? Number(val) : 0;
  };

  switch (calcMethod) {
    case 'method1': {
      const last = assessments[assessments.length - 1];
      return get(last?.key);
    }
    case 'method2':
    case 'method3':
    default: {
      return getDisplayTotal(scores, calcMethod, assessments);
    }
  }
}
