import { PLANS, PLAN_ROWS } from "@/lib/plans";

/** Plans side by side, stacked on phones. `renderAction` adds a control under each price. */
const PlanTable = ({ renderAction }) => (
  <>
    <table className="hidden w-full table-fixed text-left md:table">
      <thead>
        <tr>
          <td />
          {PLANS.map((plan) => (
            <th key={plan.id} scope="col" className="pb-7 pr-4 align-bottom font-normal">
              <span className="block font-display text-lg font-bold text-gk-fog">{plan.name}</span>
              <span className="gk-price">{plan.price}</span>
              <span className="block text-sm text-gk-haze">{plan.terms}</span>
              {renderAction && <span className="mt-5 block">{renderAction(plan)}</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {PLAN_ROWS.map(({ label, value }) => (
          <tr key={label} className="border-t border-gk-line">
            <th scope="row" className="py-4 pr-4 font-normal text-gk-haze">{label}</th>
            {PLANS.map((plan) => <td key={plan.id} className="py-4 pr-4 text-gk-fog">{value(plan)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>

    <div className="md:hidden">
      {PLANS.map((plan) => (
        <div key={plan.id} className="border-t border-gk-line py-7">
          <h3 className="font-display text-lg font-bold text-gk-fog">{plan.name}</h3>
          <p className="gk-price">{plan.price}</p>
          <p className="text-sm text-gk-haze">{plan.terms}</p>
          <dl className="mt-5 space-y-2">
            {PLAN_ROWS.map(({ label, value }) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-gk-haze">{label}</dt>
                <dd className="text-right text-gk-fog">{value(plan)}</dd>
              </div>
            ))}
          </dl>
          {renderAction && <div className="mt-6">{renderAction(plan)}</div>}
        </div>
      ))}
    </div>
  </>
);

export default PlanTable;
