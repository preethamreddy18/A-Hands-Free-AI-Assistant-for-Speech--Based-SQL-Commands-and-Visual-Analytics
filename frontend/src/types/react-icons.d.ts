declare module 'react-icons/fa' {
  import { FC, SVGProps } from 'react';
  
  export interface IconBaseProps extends SVGProps<SVGSVGElement> {
    title?: string;
  }
  
  export type IconType = FC<IconBaseProps>;
  
  export const FaSearch: IconType;
  export const FaSort: IconType;
  export const FaSortUp: IconType;
  export const FaSortDown: IconType;
  export const FaChartBar: IconType;
  export const FaChartLine: IconType;
  export const FaChartArea: IconType;
  export const FaChartPie: IconType;
  export const FaTable: IconType;
}

