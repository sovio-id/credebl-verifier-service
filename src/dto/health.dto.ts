import { ApiProperty } from "@nestjs/swagger";

export class HealthDto {
	@ApiProperty({ example: "ok" })
	status: "ok" | "error";

	@ApiProperty({ example: 123.45, description: "Process uptime in seconds" })
	uptime: number;
}
