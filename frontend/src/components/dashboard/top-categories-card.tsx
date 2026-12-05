import { InsightCard } from "@/components/dashboard/insight-card";
import { type TopCategoryItem } from "@/lib/financial-types";
import { formatCurrency } from "@/lib/financial-utils";

interface TopCategoriesCardProps {
  categories: TopCategoryItem[];
  loading?: boolean;
}

export function TopCategoriesCard({
  categories,
  loading,
}: TopCategoriesCardProps) {
  const maxAmount = Math.max(0, ...categories.map((c) => c.total_amount));

  return (
    <InsightCard
      title="Top Outcome Categories"
      description="Categories with the highest total expenditure"
      loading={loading}
      isEmpty={categories.length === 0}
    >
      <ul className="flex flex-col gap-3">
        {categories.map((item) => (
          <li key={item.category} className="flex flex-col gap-1 text-sm">
            <div className="flex items-center justify-between">
              <span className="capitalize text-muted-foreground">
                {item.category}
              </span>
              <span className="font-medium text-foreground">
                {formatCurrency(item.total_amount)}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-secondary">
              <div
                className="h-1.5 rounded-full bg-[var(--chart-outcome)]"
                style={{
                  width: `${maxAmount > 0 ? (item.total_amount / maxAmount) * 100 : 0}%`,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </InsightCard>
  );
}
